// The Country Data Pack: turns the resale-safe observation rows (the export gate in
// export.mjs keeps only commercial "yes" licenses) into ready-to-use tables.
// Pure functions, so tests can run them on a handful of rows; the CLI that reads the
// repository and writes the files is scripts/build-data-pack.mjs.
//
// Tables (see docs/bulk-data-license.md for the full file list):
//   countries      one row per place, every code we hold (ISO, UN M49, CIA, World Bank,
//                  continent, currency, web domain)
//   fields         the field catalog: definition, unit, topic tags, audience, sources,
//                  licenses, coverage, update schedule
//   observations   every row, with tags and quality flags added
//   latest         the latest value per place and field, with ranks, percentiles and
//                  per-person figures
//   latest_wide    one row per place, one column per widely covered numeric field
//   country_year   one row per place and year, one column per annual numeric field
//   regional       count, mean, median and (where it adds up) total by continent,
//                  region, World Bank region and income group
//   business_days  every day 2025-2028 for each national calendar
//   changes        what changed since the previous release, by row_id

import crypto from 'node:crypto';

export const SCHEMA_VERSION = '1.0.0';

// Same set as SECURITY_CATEGORIES in src/lib/data.js: these facts sit on the separate
// security pages of the site, away from the pages younger students use.
export const SECURITY = new Set(['military', 'conflict', 'sanctions', 'terrorism', 'transnational', 'risk']);

// Continent of each CIA region (as in src/lib/guides-data.js).
export const CONTINENT = {
  Africa: 'Africa', 'East and Southeast Asia': 'Asia', 'South Asia': 'Asia', 'Central Asia': 'Asia', 'Middle East': 'Asia',
  Europe: 'Europe', 'North America': 'North America', 'Central America and the Caribbean': 'North America',
  'South America': 'South America', 'Australia and Oceania': 'Oceania', Antarctica: 'Antarctica', Oceans: null, World: null,
};

// One spelling per unit, so a column never mixes "%" and "percent".
const UNIT_STD = { '%': 'percent', 'metric tonnes': 'tonnes', '': null };
export const stdUnit = (u) => (u == null ? null : u in UNIT_STD ? UNIT_STD[u] : u);

// Topic tags: the category gives the first tag, words in the field key add more.
const CATEGORY_TAGS = {
  intro: ['overview'], geography: ['geography'], people: ['demographics', 'society'], environment: ['environment'],
  government: ['government'], economy: ['economy'], energy: ['energy'], communications: ['digital', 'media'],
  transportation: ['transport'], military: ['defense'], conflict: ['conflict'], sanctions: ['sanctions'], space: ['space'],
  terrorism: ['terrorism'], transnational: ['cross-border'], governance: ['governance'], risk: ['risk'], climate: ['climate'],
  agriculture: ['agriculture', 'food'], travel: ['travel'], codes: ['identifiers'], derived: ['indicators'],
};
const KEY_TAGS = [
  [/gdp|inflation|debt|budget|deficit|reserves|exchange|current_account|tax/, 'macroeconomics'],
  [/population|birth|death_rate|fertility|migra|age_|median_age|urban/, 'population'],
  [/health|mortality|life_expectancy|hiv|obesity|physician|hospital|maternal/, 'health'],
  [/school|education|literacy/, 'education'],
  [/emission|co2|ghg|forest|methane|climate/, 'climate'],
  [/electric|oil|gas|coal|petroleum|renewable|nuclear|energy/, 'energy'],
  [/internet|phone|broadband|telecom|mobile/, 'digital'],
  [/export|import|trade/, 'trade'],
  [/unemploy|labor|labour|wage|employment|hours/, 'labor'],
  [/holiday|working_day|weekend|time_zone|utc/, 'calendar'],
  [/advisory|travel/, 'travel'],
  [/airport|railway|road|port|waterway/, 'infrastructure'],
  [/area|coastline|border|elevation|terrain|land/, 'land'],
  [/refugee|displaced|asylum/, 'displacement'],
  [/battle|fatalit|violence|deaths/, 'violence'],
  [/leader|chief_of_state|head_of_government|election|parliament/, 'politics'],
];
export function fieldTags(field) {
  const tags = new Set(CATEGORY_TAGS[field.category] ?? [field.category]);
  for (const [re, tag] of KEY_TAGS) if (re.test(field.key)) tags.add(tag);
  return [...tags];
}

// What kind of number a row is. The CIA Factbook marks its estimates "est.".
const flat = (v) => (v == null ? null : typeof v !== 'object' ? String(v) : Array.isArray(v) ? v.map(flat).join('; ') : Object.entries(v).map(([k, x]) => (k === 'text' ? flat(x) : `${k}: ${flat(x)}`)).join('; '));
export const valueText = (r) => (r.value_text ?? flat(r.value) ?? null);
export function valueKind(r) {
  if (r.method === 'forecast') return 'forecast';
  if (r.method === 'derived' || r.method === 'computed') return 'derived';
  if (r.method === 'estimate') return 'estimate';
  if (r.method === 'reported') return 'official';
  if (/\best\b\.?/i.test(valueText(r) ?? '')) return 'estimate';
  return 'compiled';
}

// Period shape: 2024 -> year, 2024/25 -> fiscal_year, 2024-05 -> month, 2024-Q2 -> quarter,
// 2024-05-01 -> date, blank -> none. period_year is the first year named.
export function periodInfo(period) {
  const p = period == null ? '' : String(period);
  const year = /^\d{4}/.test(p) ? Number(p.slice(0, 4)) : null;
  const type = !p ? 'none' : /^\d{4}$/.test(p) ? 'year' : /^\d{4}\/\d{2,4}$/.test(p) ? 'fiscal_year' : /^\d{4}-Q[1-4]$/.test(p) ? 'quarter' : /^\d{4}-\d{2}$/.test(p) ? 'month' : /^\d{4}-\d{2}-\d{2}/.test(p) ? 'date' : 'other';
  return { year, type };
}
const periodKey = (p) => (p ? String(p).slice(-10) : '');

// Stable id for a row: the same place, field, period and source always get the same id,
// so a buyer can join releases and the change file can match rows.
export const rowIdOf = (r) => crypto.createHash('sha1').update([r.entity_id, r.field_key, r.period ?? '', r.source_id].join('|')).digest('hex').slice(0, 16);

// Index of the current value per place and field, inside the pack: latest period, then
// the source with the higher priority (as the site's current_value view), never a forecast.
export function latestIndex(rows, priorityOf = () => 0) {
  const best = new Map();
  for (const r of rows) {
    if (r.method === 'forecast') continue;
    const k = `${r.entity_id}|${r.field_key}`;
    const prev = best.get(k);
    if (!prev) { best.set(k, r); continue; }
    const pa = periodKey(r.period), pb = periodKey(prev.period);
    if (pa > pb || (pa === pb && priorityOf(r.source_id) > priorityOf(prev.source_id))) best.set(k, r);
  }
  return best;
}

// Rows from two sources for the same place, field, unit and year that differ by more
// than `limit` (25%, the same line the refresh scripts use for their review files).
export function divergences(rows, limit = 0.25) {
  const groups = new Map();
  for (const r of rows) {
    if (r.value_num == null) continue;
    const { year } = periodInfo(r.period);
    if (year == null) continue;
    const k = `${r.entity_id}|${r.field_key}|${year}|${stdUnit(r.unit)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const out = new Map(); // row -> other source ids
  for (const list of groups.values()) {
    if (new Set(list.map((r) => r.source_id)).size < 2) continue;
    for (const r of list) {
      const others = list.filter((o) => o.source_id !== r.source_id && gap(r.value_num, o.value_num) > limit);
      if (others.length) out.set(r, [...new Set(others.map((o) => o.source_id))]);
    }
  }
  return out;
}
const gap = (a, b) => {
  const lo = Math.min(Math.abs(a), Math.abs(b)), hi = Math.max(Math.abs(a), Math.abs(b));
  if (Math.sign(a) !== Math.sign(b) && a !== 0 && b !== 0) return Infinity;
  return lo === 0 ? (hi === 0 ? 0 : Infinity) : (hi - lo) / lo;
};

// Every row with its tags and flags. Columns are listed in OBS_COLUMNS.
export const OBS_COLUMNS = [
  'row_id', 'entity_id', 'entity_name', 'iso3', 'field_key', 'field_label', 'category', 'tags', 'audience',
  'value_num', 'value_text', 'unit', 'period', 'period_year', 'period_type', 'value_kind', 'is_latest', 'is_stale',
  'diverges_from', 'source_id', 'license_id', 'attribution_required', 'as_of', 'retrieved_at', 'note', 'url',
];
export function tagRows(rows, { entities, fields, sources, licenses, buildYear, staleYears = 5 }) {
  const ent = new Map(entities.map((e) => [e.id, e]));
  const fld = new Map(fields.map((f) => [f.key, f]));
  const tags = new Map(fields.map((f) => [f.key, fieldTags(f).join(';')]));
  const latest = latestIndex(rows, (id) => sources.get(id)?.priority ?? 0);
  const latestSet = new Set(latest.values());
  const div = divergences(rows);
  const used = new Map();
  const out = rows.map((r) => {
    const e = ent.get(r.entity_id) ?? {};
    const f = fld.get(r.field_key) ?? { key: r.field_key, category: r.field_key.split('.')[0] };
    const { year, type } = periodInfo(r.period);
    let id = rowIdOf(r);
    const n = (used.get(id) ?? 0) + 1;
    used.set(id, n);
    if (n > 1) id = `${id}-${n}`; // the same place, field, period and source twice (rare)
    const isLatest = latestSet.has(r);
    const lic = licenses.get(r.license_id) ?? {};
    return {
      row_id: id, entity_id: r.entity_id, entity_name: e.name ?? r.entity_id, iso3: e.iso3 ?? null,
      field_key: r.field_key, field_label: f.label ?? r.field_key, category: f.category,
      tags: tags.get(r.field_key) ?? (CATEGORY_TAGS[f.category] ?? [f.category]).join(';'),
      audience: SECURITY.has(f.category) ? 'security' : 'general',
      value_num: r.value_num ?? null, value_text: r.value_num != null ? null : valueText(r),
      unit: stdUnit(r.unit ?? f.unit ?? null), period: r.period == null || r.period === '' ? null : String(r.period),
      period_year: year, period_type: type, value_kind: valueKind(r),
      is_latest: isLatest, is_stale: isLatest && year != null && year < buildYear - staleYears,
      diverges_from: div.has(r) ? div.get(r).join(';') : null,
      source_id: r.source_id, license_id: r.license_id, attribution_required: !NO_ATTRIBUTION.has(r.license_id) && !!lic.id,
      as_of: r.as_of ?? null, retrieved_at: r.retrieved_at ?? null, note: r.note ?? null, url: r.url ?? null,
    };
  });
  return out.sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.field_key.localeCompare(b.field_key) || periodKey(a.period).localeCompare(periodKey(b.period)) || a.source_id.localeCompare(b.source_id));
}
export const NO_ATTRIBUTION = new Set(['public-domain-us-gov', 'cc0-1.0', 'public-domain-dedication', 'public-domain-iana-tz', 'public-domain-prc-official', 'public-domain']);

// The country code lookup table.
export const COUNTRY_COLUMNS = [
  'entity_id', 'name', 'name_official', 'name_local', 'kind', 'parent_id', 'iso2', 'iso3', 'iso_numeric', 'un_m49', 'cia_gec',
  'continent', 'cia_region', 'wb_region', 'wb_income_group', 'wb_lending_type', 'currency_codes', 'internet_tld', 'capital',
  'latitude', 'longitude',
];
export function countryTable(entities, { currencies = [], wb = [], tlds = new Map() } = {}) {
  const cur = new Map();
  for (const c of currencies) for (const p of c.places ?? []) { if (!cur.has(p)) cur.set(p, []); cur.get(p).push(c.code); }
  const wbBy = new Map();
  for (const w of wb) { if (w.entity_id) wbBy.set(w.entity_id, w); if (w.iso3) wbBy.set(`iso3:${w.iso3}`, w); }
  return entities.map((e) => {
    const w = wbBy.get(e.id) ?? (e.iso3 ? wbBy.get(`iso3:${e.iso3}`) : null) ?? {};
    return {
      entity_id: e.id, name: e.name, name_official: e.name_official ?? null, name_local: e.name_local ?? null, kind: e.kind,
      parent_id: e.parent_id ?? null, iso2: e.iso2 ?? null, iso3: e.iso3 ?? null, iso_numeric: e.iso_num ?? null, un_m49: e.m49 ?? null,
      cia_gec: e.gec ?? null, continent: CONTINENT[e.region] ?? null, cia_region: e.region ?? null,
      wb_region: w.wb_region ?? null, wb_income_group: w.wb_income_group ?? null, wb_lending_type: w.wb_lending_type ?? null,
      currency_codes: (cur.get(e.id) ?? []).sort().join(';') || null, internet_tld: tlds.get(e.id) ?? null, capital: e.capital ?? null,
      latitude: e.centroid?.[0] ?? null, longitude: e.centroid?.[1] ?? null,
    };
  });
}
// ".jp" from the Factbook's internet country code text ("jp" or ".jp; note - ...").
export const tldOf = (text) => {
  const m = String(text ?? '').match(/\.?([a-z]{2,3})\b/i);
  return m ? `.${m[1].toLowerCase()}` : null;
};

// The field catalog: one row per field in the pack.
export const FIELD_COLUMNS = [
  'key', 'label', 'category', 'category_title', 'tags', 'audience', 'description', 'unit', 'value_type', 'numeric_rows',
  'rankable', 'higher_is', 'places', 'rows', 'first_year', 'last_year', 'sources', 'license_ids', 'update_schedule',
];
export function fieldCatalog(tagged, { fields, sources, categories }) {
  const cat = new Map(categories.map((c) => [c.id, c.title]));
  const stat = new Map();
  for (const r of tagged) {
    let s = stat.get(r.field_key);
    if (!s) stat.set(r.field_key, (s = { rows: 0, num: 0, places: new Set(), sources: new Set(), lic: new Set(), min: Infinity, max: -Infinity, units: new Map() }));
    s.rows++; s.places.add(r.entity_id); s.sources.add(r.source_id); s.lic.add(r.license_id);
    if (r.value_num != null) s.num++;
    if (r.unit) s.units.set(r.unit, (s.units.get(r.unit) ?? 0) + 1);
    if (r.period_year != null) { s.min = Math.min(s.min, r.period_year); s.max = Math.max(s.max, r.period_year); }
  }
  const fld = new Map(fields.map((f) => [f.key, f]));
  return [...stat].map(([key, s]) => {
    const f = fld.get(key) ?? { key, category: key.split('.')[0], label: key };
    const unit = [...s.units].sort((a, b) => b[1] - a[1])[0]?.[0] ?? stdUnit(f.unit) ?? null;
    return {
      key, label: f.label, category: f.category, category_title: cat.get(f.category) ?? f.category, tags: fieldTags(f).join(';'),
      audience: SECURITY.has(f.category) ? 'security' : 'general', description: f.description ?? null, unit, value_type: s.num === s.rows ? 'number' : s.num ? 'mixed' : 'text',
      numeric_rows: s.num, rankable: !!f.rankable, higher_is: f.higher_is ?? null, places: s.places.size, rows: s.rows,
      first_year: Number.isFinite(s.min) ? s.min : null, last_year: Number.isFinite(s.max) ? s.max : null,
      sources: [...s.sources].sort().join(';'), license_ids: [...s.lic].sort().join(';'),
      update_schedule: [...s.sources].map((id) => sources.get(id)?.cadence).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' | ') || null,
    };
  }).sort((a, b) => a.key.localeCompare(b.key));
}

// Units that add up over people, so a per-person figure and a regional total make sense.
const PER_PERSON = {
  USD: { scale: 1, unit: 'USD per person' },
  tonnes: { scale: 1, unit: 'kg per person', factor: 1000 },
  'million tonnes CO2e': { scale: 1e6, unit: 'tonnes CO2e per person' },
  deaths: { scale: 1, unit: 'deaths per 100,000 people', factor: 1e5 },
  'sq km': { scale: 1, unit: 'sq km per 1,000 people', factor: 1000 },
};
const ADDITIVE = new Set(['USD', 'tonnes', 'million tonnes CO2e', 'deaths', 'sq km', 'people', 'airports', 'km']);
const isPerCapitaKey = (k) => /per_capita|per_person|_rate$|_share|_pct|density/.test(k);

export const LATEST_COLUMNS = [
  'row_id', 'entity_id', 'entity_name', 'iso3', 'kind', 'continent', 'field_key', 'field_label', 'category', 'audience',
  'value_num', 'value_text', 'unit', 'period', 'period_year', 'value_kind', 'is_stale', 'rank', 'rank_of', 'percentile',
  'per_person', 'per_person_unit', 'source_id', 'license_id', 'url',
];
export function latestTable(tagged, { countries, fields }) {
  const ctry = new Map(countries.map((c) => [c.entity_id, c]));
  const fld = new Map(fields.map((f) => [f.key, f]));
  const latest = tagged.filter((r) => r.is_latest);
  const pop = new Map(latest.filter((r) => r.field_key === 'people.population' && r.value_num > 0).map((r) => [r.entity_id, r.value_num]));
  // Ranks among sovereign states, highest value first (as on the site's ranking pages).
  const ranks = new Map();
  const byField = new Map();
  for (const r of latest) {
    if (r.value_num == null || !fld.get(r.field_key)?.rankable || ctry.get(r.entity_id)?.kind !== 'sovereign') continue;
    if (!byField.has(r.field_key)) byField.set(r.field_key, []);
    byField.get(r.field_key).push(r);
  }
  for (const list of byField.values()) {
    list.sort((a, b) => b.value_num - a.value_num);
    let rank = 0, prev;
    list.forEach((r, i) => {
      if (r.value_num !== prev) rank = i + 1;
      prev = r.value_num;
      ranks.set(r, { rank, of: list.length, pct: list.length > 1 ? Math.round((1 - (rank - 1) / (list.length - 1)) * 1000) / 10 : 100 });
    });
  }
  return latest.map((r) => {
    const c = ctry.get(r.entity_id) ?? {};
    const k = ranks.get(r);
    const pp = PER_PERSON[r.unit];
    const p = pop.get(r.entity_id);
    const per = pp && p && r.value_num != null && !isPerCapitaKey(r.field_key) && r.field_key !== 'people.population'
      ? round((r.value_num * pp.scale * (pp.factor ?? 1)) / p) : null;
    return {
      row_id: r.row_id, entity_id: r.entity_id, entity_name: r.entity_name, iso3: r.iso3, kind: c.kind ?? null, continent: c.continent ?? null,
      field_key: r.field_key, field_label: r.field_label, category: r.category, audience: r.audience,
      value_num: r.value_num, value_text: r.value_text, unit: r.unit, period: r.period, period_year: r.period_year, value_kind: r.value_kind,
      is_stale: r.is_stale, rank: k?.rank ?? null, rank_of: k?.of ?? null, percentile: k?.pct ?? null,
      per_person: per, per_person_unit: per != null ? pp.unit : null, source_id: r.source_id, license_id: r.license_id, url: r.url,
    };
  });
}
const round = (n) => (n == null ? null : Math.abs(n) >= 100 ? Math.round(n * 10) / 10 : Math.round(n * 10000) / 10000);

// Fields wide enough for a one-row-per-place table: numeric, 50+ places.
export function wideFields(latest, min = 50) {
  const count = new Map();
  for (const r of latest) if (r.value_num != null) count.set(r.field_key, (count.get(r.field_key) ?? 0) + 1);
  return [...count].filter(([, n]) => n >= min).map(([k]) => k).sort();
}
export function latestWide(latest, countries, keys) {
  const by = new Map();
  for (const r of latest) if (r.value_num != null) by.set(`${r.entity_id}|${r.field_key}`, r.value_num);
  return countries.map((c) => {
    const row = { entity_id: c.entity_id, name: c.name, iso3: c.iso3, kind: c.kind, continent: c.continent, wb_income_group: c.wb_income_group };
    for (const k of keys) row[k] = by.get(`${c.entity_id}|${k}`) ?? null;
    return row;
  });
}

// Country x year panel: annual numeric values, one source per place and field (the one
// that gives the latest value, so a series never mixes two publishers' methods).
export function countryYear(tagged, { minPlaces = 50 } = {}) {
  const latestSource = new Map(tagged.filter((r) => r.is_latest).map((r) => [`${r.entity_id}|${r.field_key}`, r.source_id]));
  const cells = new Map();
  const places = new Map();
  for (const r of tagged) {
    if (r.value_num == null || r.period_type !== 'year' || r.value_kind === 'forecast') continue;
    if (latestSource.get(`${r.entity_id}|${r.field_key}`) !== r.source_id) continue;
    const k = `${r.entity_id}|${r.period_year}`;
    if (!cells.has(k)) cells.set(k, { entity_id: r.entity_id, entity_name: r.entity_name, iso3: r.iso3, year: r.period_year });
    cells.get(k)[r.field_key] = r.value_num;
    if (!places.has(r.field_key)) places.set(r.field_key, new Set());
    places.get(r.field_key).add(r.entity_id);
  }
  const keys = [...places].filter(([, s]) => s.size >= minPlaces).map(([k]) => k).sort();
  const rows = [...cells.values()]
    .filter((c) => keys.some((k) => c[k] != null))
    .map((c) => Object.fromEntries([['entity_id', c.entity_id], ['entity_name', c.entity_name], ['iso3', c.iso3], ['year', c.year], ...keys.map((k) => [k, c[k] ?? null])]))
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.year - b.year);
  return { keys, rows };
}

// Group statistics of the latest values among sovereign states.
export const REGIONAL_COLUMNS = ['group_type', 'group', 'field_key', 'unit', 'countries', 'mean', 'median', 'min', 'max', 'total', 'latest_year'];
export function regionalTable(latest, countries, keys) {
  const ctry = new Map(countries.map((c) => [c.entity_id, c]));
  const want = new Set(keys);
  const groups = new Map();
  const add = (type, name, r) => {
    if (!name) return;
    const k = `${type}|${name}|${r.field_key}`;
    if (!groups.has(k)) groups.set(k, { group_type: type, group: name, field_key: r.field_key, unit: r.unit, vals: [], years: [] });
    groups.get(k).vals.push(r.value_num);
    if (r.period_year != null) groups.get(k).years.push(r.period_year);
  };
  for (const r of latest) {
    const c = ctry.get(r.entity_id);
    if (r.value_num == null || !want.has(r.field_key) || c?.kind !== 'sovereign') continue;
    add('world', 'World', r);
    add('continent', c.continent, r);
    add('cia_region', c.cia_region, r);
    add('wb_region', c.wb_region, r);
    add('wb_income_group', c.wb_income_group, r);
  }
  return [...groups.values()].filter((g) => g.vals.length >= 3).map((g) => {
    const v = [...g.vals].sort((a, b) => a - b);
    const mid = v.length >> 1;
    return {
      group_type: g.group_type, group: g.group, field_key: g.field_key, unit: g.unit, countries: v.length,
      mean: round(v.reduce((a, b) => a + b, 0) / v.length), median: round(v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2),
      min: v[0], max: v[v.length - 1], total: ADDITIVE.has(g.unit) && !isPerCapitaKey(g.field_key) ? round(v.reduce((a, b) => a + b, 0)) : null,
      latest_year: g.years.length ? Math.max(...g.years) : null,
    };
  }).sort((a, b) => a.group_type.localeCompare(b.group_type) || a.group.localeCompare(b.group) || a.field_key.localeCompare(b.field_key));
}

// Every day of each national calendar: weekend, holiday, make-up working day.
export const BUSINESS_DAY_COLUMNS = ['entity_id', 'iso2', 'date', 'weekday', 'is_weekend', 'is_holiday', 'is_working_day', 'day_kind', 'holiday_name', 'local_name', 'status', 'source_id', 'license_id'];
export function businessDays(calendars) {
  const out = [];
  for (const cal of calendars) {
    if (cal.subdivision) continue;
    const special = new Map();
    for (const d of cal.days ?? []) if (!special.has(d.date) || d.kind === 'makeup_workday') special.set(d.date, d);
    const weekend = new Set((cal.weekend ?? [6, 7]).map(Number)); // ISO: 1 = Monday ... 7 = Sunday
    for (const y of cal.years ?? []) {
      for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += 864e5) {
        const date = new Date(t).toISOString().slice(0, 10);
        const wd = (new Date(t).getUTCDay() + 6) % 7;
        const d = special.get(date);
        const isWeekend = weekend.has(wd + 1);
        const isMakeup = d?.kind === 'makeup_workday';
        const isHoliday = !!d && !isMakeup;
        out.push({
          entity_id: cal.entity_id, iso2: cal.iso2 ?? null, date, weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][wd],
          is_weekend: isWeekend, is_holiday: isHoliday, is_working_day: isMakeup || (!isWeekend && !isHoliday),
          day_kind: d?.kind ?? (isWeekend ? 'weekend' : 'workday'), holiday_name: d?.name ?? null, local_name: d?.local_name ?? null,
          status: cal.status ?? null, source_id: cal.source_id, license_id: cal.license_id,
        });
      }
    }
  }
  return out;
}

// What changed since the last release, matched by row_id.
export const CHANGE_COLUMNS = ['change', 'row_id', 'entity_id', 'field_key', 'period', 'source_id', 'old_value', 'new_value', 'unit'];
export function diffRows(prev, next) {
  const shown = (r) => (r.value_num != null ? String(r.value_num) : r.value_text ?? '');
  const before = new Map(prev.map((r) => [r.row_id, r]));
  const after = new Map(next.map((r) => [r.row_id, r]));
  const out = [];
  for (const [id, r] of after) {
    const o = before.get(id);
    if (!o) out.push({ change: 'added', row_id: id, entity_id: r.entity_id, field_key: r.field_key, period: r.period, source_id: r.source_id, old_value: null, new_value: shown(r), unit: r.unit });
    else if (shown(o) !== shown(r)) out.push({ change: 'changed', row_id: id, entity_id: r.entity_id, field_key: r.field_key, period: r.period, source_id: r.source_id, old_value: shown(o), new_value: shown(r), unit: r.unit });
  }
  for (const [id, o] of before) if (!after.has(id)) out.push({ change: 'removed', row_id: id, entity_id: o.entity_id, field_key: o.field_key, period: o.period, source_id: o.source_id, old_value: shown(o), new_value: null, unit: o.unit });
  const order = { changed: 0, added: 1, removed: 2 };
  return out.sort((a, b) => order[a.change] - order[b.change] || a.entity_id.localeCompare(b.entity_id) || a.field_key.localeCompare(b.field_key));
}

// CSV with quotes only where needed.
const esc = (v) => (v == null ? '' : typeof v === 'boolean' ? (v ? 'true' : 'false') : /[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
export const toCsv = (cols, rows) => [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
// The same CSV as a Buffer, joined in pieces: a table with millions of rows is longer than the
// longest string JavaScript allows.
export function csvBuffer(cols, rows, step = 100000) {
  const parts = [Buffer.from(cols.join(',') + '\n')];
  for (let i = 0; i < rows.length; i += step) parts.push(Buffer.from(rows.slice(i, i + step).map((r) => cols.map((c) => esc(r[c])).join(',')).join('\n') + '\n'));
  return Buffer.concat(parts);
}
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Frictionless Table Schema type of each column.
const NUMBER_COLS = new Set(['value_num', 'per_person', 'percentile', 'mean', 'median', 'min', 'max', 'total', 'latitude', 'longitude', 'deaths_best', 'deaths_low', 'deaths_high', 'deaths_civilians', 'value_total_usd', 'value_mde_usd', 'total_usd', 'peace_security_usd', 'military_usd', 'value_tonnes', 'world_share_pct', 'download_median_mbps', 'download_slow_mbps', 'download_fast_mbps', 'upload_median_mbps', 'latency_median_ms', 'latency_slow_ms', 'loss_median_pct']);
const INT_COLS = new Set(['period_year', 'rank', 'rank_of', 'countries', 'latest_year', 'year', 'places', 'rows', 'numeric_rows', 'first_year', 'last_year', 'fiscal_year', 'events', 'entries', 'facts', 'tokens_est', 'location_precision', 'date_precision', 'level_native', 'level_norm', 'elevation_ft', 'runway_ft', 'checked_count', 'edition', 'legal_entities', 'companies', 'funds', 'branches', 'public_bodies', 'current_records', 'with_known_parent', 'foreign_owned_entities', 'owned_abroad', 'download_tests', 'upload_tests']);
const BOOL_COLS = new Set(['is_latest', 'is_stale', 'attribution_required', 'rankable', 'is_weekend', 'is_holiday', 'is_working_day', 'regional', 'scheduled', 'us_critical_mineral', 'foreign_owned', 'cross_border', 'enough_tests']);
export const columnType = (c, numericKeys = new Set()) => (BOOL_COLS.has(c) ? 'boolean' : INT_COLS.has(c) ? 'integer' : NUMBER_COLS.has(c) || numericKeys.has(c) ? 'number' : c === 'date' ? 'date' : 'string');
