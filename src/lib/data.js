// Build-time data layer. Mirrors the data scope spec (Part 4):
//   entity, field, source, license tables + observation rows,
//   and a current_value view that pages and the API read from.
//
// Every folder in datasets/ is a source: source.json, optional fields.json,
// and observations.json (or an observations/ folder of per-entity files).

import fs from 'node:fs';
import path from 'node:path';
import { CATEGORIES } from '../../scripts/lib/fields.mjs';
import { valueList } from './display.js';
import { neutralize, sizeBasis } from './neutral.js';

const ROOT = process.cwd();
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
export const SITE = 'https://diplomatica.io';
export { CATEGORIES };

const once = (fn) => { let v; let done = false; return () => (done ? v : ((done = true), (v = fn()))); };

export const getEntities = once(() => readJson('data/entities.json'));
export const getLicenses = once(() => new Map(readJson('data/licenses.json').map((l) => [l.id, l])));

// Country images (flag, locator map) from data/media.json, built by scripts/media/build-media.mjs.
// Each row carries its creator, source and license, like a fact.
const getMediaRows = once(() => (fs.existsSync(path.join(ROOT, 'data/media.json')) ? readJson('data/media.json') : []));
export const getMedia = (entityId) => Object.fromEntries(getMediaRows().filter((m) => m.entity_id === entityId).map((m) => [m.kind, m]));

const getDatasetDirs = once(() => fs.readdirSync(path.join(ROOT, 'datasets'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(ROOT, 'datasets', d.name, 'source.json')))
  .map((d) => d.name));

export const getSources = once(() => new Map(getDatasetDirs().map((d) => {
  const s = readJson(`datasets/${d}/source.json`);
  return [s.id, { ...s, dir: d }];
})));

export const getFields = once(() => {
  const all = [];
  for (const d of getDatasetDirs()) {
    const p = `datasets/${d}/fields.json`;
    if (fs.existsSync(path.join(ROOT, p))) all.push(...readJson(p));
  }
  const map = new Map();
  for (const f of all) if (!map.has(f.key)) map.set(f.key, f);
  const catOrder = new Map(CATEGORIES.map((c, i) => [c.id, i]));
  return [...map.values()].sort((a, b) => (catOrder.get(a.category) ?? 99) - (catOrder.get(b.category) ?? 99) || (a.order ?? 1e6) - (b.order ?? 1e6) || a.label.localeCompare(b.label));
});
const fieldMap = once(() => new Map(getFields().map((f) => [f.key, f])));
// Old keys (aliases) resolve to their current field, so renames never break links.
export const getAliasMap = once(() => new Map(getFields().flatMap((f) => (f.aliases ?? []).map((a) => [a, f.key]))));
export const resolveFieldKey = (key) => (fieldMap().has(key) ? key : getAliasMap().get(key) ?? null);
export const getField = (key) => fieldMap().get(resolveFieldKey(key));
export const publicFields = () => getFields().filter((f) => f.tier !== 'premium');

const entityMap = once(() => {
  const m = new Map();
  for (const e of getEntities()) {
    m.set(e.id, e);
    if (e.iso3 && !m.has(e.iso3)) m.set(e.iso3, e);
    if (e.gec) m.set(`gec:${e.gec}`, e);
  }
  return m;
});
export const getEntity = (id) => entityMap().get(id);

// Resolves the entity key on an observation row: entity_id, or iso3/gec aliases.
function resolveEntityId(row) {
  if (row.entity_id && entityMap().has(row.entity_id)) return entityMap().get(row.entity_id).id;
  if (row.iso3 && entityMap().has(row.iso3)) return entityMap().get(row.iso3).id;
  if (row.gec && entityMap().has(`gec:${row.gec}`)) return entityMap().get(`gec:${row.gec}`).id;
  return null;
}

// All observation rows, grouped by entity.
const getObservations = once(() => {
  const byEntity = new Map();
  const push = (row) => {
    const id = resolveEntityId(row);
    if (!id) return;
    row.entity_id = id;
    if (!byEntity.has(id)) byEntity.set(id, []);
    byEntity.get(id).push(row);
  };
  for (const d of getDatasetDirs()) {
    const file = path.join(ROOT, 'datasets', d, 'observations.json');
    const dir = path.join(ROOT, 'datasets', d, 'observations');
    if (fs.existsSync(file)) readJson(`datasets/${d}/observations.json`).forEach(push);
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) readJson(`datasets/${d}/observations/${f}`).forEach(push);
  }
  return byEntity;
});

const periodKey = (p) => (p ? String(p).slice(-10) : '');

// current_value view: latest period per entity and field, then the highest-priority source.
const getCurrent = once(() => {
  const sources = getSources();
  const out = new Map();
  for (const [id, rows] of getObservations()) {
    const best = new Map();
    for (const r of rows) {
      if (r.method === 'forecast') continue; // a projection never beats an actual
      r.field_key = resolveFieldKey(r.field_key) ?? r.field_key;
      const prev = best.get(r.field_key);
      if (!prev) { best.set(r.field_key, r); continue; }
      const pa = periodKey(r.period), pb = periodKey(prev.period);
      const qa = sources.get(r.source_id)?.priority ?? 0, qb = sources.get(prev.source_id)?.priority ?? 0;
      if (pa > pb || (pa === pb && qa > qb)) best.set(r.field_key, r);
    }
    supersedeLeaders(best);
    out.set(id, best);
  }
  // Areas are read before any rewording, so the order of entities does not matter.
  const areaOf = (id) => sizeBasis(out.get(id)?.get('geography.area'));
  const nameOf = (id) => nameIn(getEntity(id));
  for (const [id, best] of out) neutralize(id, best, { areaOf, nameOf });
  return out;
});

// The Factbook's executive-branch text names the chief of state and head of
// government as of February 2026. When a newer, checked leaders entry exists,
// those two lines are dropped from the view (the stored row is unchanged), so a
// page never names two different prime ministers.
const LEADER_LINE = /^(chief of state|head of government)$/i;
function supersedeLeaders(best) {
  const leaders = best.get('government.leaders');
  const exec = best.get('government.executive_branch');
  if (!leaders || !exec || leaders.source_id === exec.source_id || !Array.isArray(exec.value?.items)) return;
  if (!exec.value.items.some((i) => LEADER_LINE.test(i.label))) return;
  const src = getSources().get(leaders.source_id);
  const m = String(leaders.period ?? '').match(/^(\d{4})-(\d{2})/);
  const when = m ? `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m[2] - 1]} ${m[1]}` : leaders.period;
  best.set('government.executive_branch', {
    ...exec,
    value: {
      ...exec.value,
      items: exec.value.items.filter((i) => !LEADER_LINE.test(i.label)),
    },
    note: [exec.note, `The Factbook's February 2026 chief of state and head of government are left out here; see Current leaders (${src?.short_name ?? src?.publisher ?? leaders.source_id}, ${when}).`].filter(Boolean).join(' '),
  });
}

export function currentValues(entityId, { includePremium = false } = {}) {
  const m = getCurrent().get(entityId) || new Map();
  if (includePremium) return m;
  return new Map([...m].filter(([k]) => getField(k)?.tier !== 'premium'));
}

export function currentValue(entityId, key) {
  return getCurrent().get(entityId)?.get(key) ?? null;
}

// Every stored observation of one field for one entity, from every source (oldest first).
export const observationsOf = (entityId, key) => (getObservations().get(entityId) ?? [])
  .filter((r) => (resolveFieldKey(r.field_key) ?? r.field_key) === key)
  .sort((a, b) => periodKey(a.period).localeCompare(periodKey(b.period)));

// Every period of one field for one entity, oldest first, from the source that supplies
// the current value (so a trend never mixes two publishers' methods).
export function history(entityId, key) {
  const cur = currentValue(entityId, key);
  if (!cur) return [];
  const byPeriod = new Map();
  for (const r of getObservations().get(entityId) ?? []) {
    if (r.field_key !== key || r.source_id !== cur.source_id || r.value_num == null || r.method === 'forecast') continue;
    byPeriod.set(String(r.period), r);
  }
  return [...byPeriod.values()].sort((a, b) => periodKey(a.period).localeCompare(periodKey(b.period)));
}

// Members of an alliance or group (data/groups.json), from each country's
// government.group_memberships value. Sorted by join date, then name.
export const getGroups = once(() => readJson('data/groups.json'));
export function groupMembers(slug) {
  const out = [];
  for (const e of getEntities()) {
    const obs = currentValue(e.id, 'government.group_memberships');
    const it = obs?.value?.items?.find((x) => x.slug === slug);
    if (it) out.push({ entity: e, since: it.since ?? null, obs });
  }
  return out.sort((a, b) => (a.since ?? '9999').localeCompare(b.since ?? '9999') || a.entity.name.localeCompare(b.entity.name));
}

// Rankings among sovereign states, by value_num, highest first.
const rankCache = new Map();
export function ranking(key) {
  if (rankCache.has(key)) return rankCache.get(key);
  const rows = getEntities()
    .filter((e) => e.kind === 'sovereign')
    .map((e) => ({ entity: e, obs: currentValue(e.id, key) }))
    .filter((r) => r.obs?.value_num != null)
    .sort((a, b) => b.obs.value_num - a.obs.value_num)
    .map((r, i) => ({ ...r, rank: i + 1 }));
  rankCache.set(key, rows);
  return rows;
}
// The ranking for one earlier year, from each country's history (same source as its
// current value), so a ranking page can answer "highest in 2024" questions. Returns
// null unless the year covers at least 60% of the countries in the current ranking.
export function rankingForYear(key, year) {
  const current = ranking(key);
  const rows = current
    .map(({ entity }) => ({ entity, obs: history(entity.id, key).find((o) => String(o.period) === String(year)) }))
    .filter((r) => r.obs?.value_num != null)
    .sort((a, b) => b.obs.value_num - a.obs.value_num)
    .map((r, i) => ({ ...r, rank: i + 1 }));
  return rows.length >= 3 && rows.length >= current.length * 0.6 ? rows : null;
}
export function rankOf(entityId, key) {
  const rows = ranking(key);
  const hit = rows.find((r) => r.entity.id === entityId);
  return hit ? { rank: hit.rank, of: rows.length } : null;
}

// ---- Presentation ----

// Military, conflict, terrorism, risk and transnational-issue facts live on a separate
// "Security and conflict" page per country (/country/<id>/security/), away from the main
// country page that younger students use. They stay in the API, Markdown and sitemaps.
export const SECURITY_CATEGORIES = new Set(['military', 'conflict', 'sanctions', 'terrorism', 'transnational', 'risk']);
export const isSecurityKey = (key) => SECURITY_CATEGORIES.has(getField(key)?.category);
export const securityPath = (e) => `/country/${e.id}/security/`;
// Crop and food trade values sit in one table with the anchor #food.
export const factAnchor = (key) => (getField(key)?.category === 'agriculture' ? 'food' : key);
export const pageUrl = (e, key) => `${SITE}/country/${e.id}/${key && isSecurityKey(key) ? 'security/' : ''}${key ? `#${factAnchor(key)}` : ''}`;

export function plainValue(v) {
  if (v == null) return null;
  if (typeof v !== 'object') return v;
  const strip = (s) => s?.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const conv = (n) => {
    if (Array.isArray(n.list) && !n.text && !n.items && !n.note) return n.list.map(strip);
    if (!n.items && !n.note && !n.list) return strip(n.text) ?? null;
    const o = {};
    if (n.text) o.text = strip(n.text);
    if (n.items) for (const it of n.items) o[it.label] = conv(it);
    if (Array.isArray(n.list)) o.list = n.list.map(strip);
    if (n.note) o.note = strip(n.note);
    return o;
  };
  return conv(v);
}

export function cite(e, f, obs) {
  const src = getSources().get(obs.source_id);
  const period = obs.period ? ` (${obs.period})` : '';
  const from = obs.release ? `${src?.publisher ?? obs.source_id}, ${obs.release}` : `${src?.publisher ?? obs.source_id}, ${src?.dataset ?? ''}`;
  return `Diplomatica Factbook, ${e.name}, ${f?.label || obs.field_key}${period}, from ${from}, retrieved ${obs.retrieved_at}. ${pageUrl(e, obs.field_key)}`.replace(/, ,/g, ',');
}

// One fact in the API shape from the spec.
export function fact(e, obs) {
  const f = getField(obs.field_key);
  const src = getSources().get(obs.source_id);
  const lic = getLicenses().get(obs.license_id);
  const list = valueList(obs.field_key, obs.value);
  return {
    entity: e.id,
    field: obs.field_key,
    label: f?.label ?? obs.field_key,
    value: plainValue(obs.value),
    value_num: obs.value_num ?? null,
    unit: obs.unit ?? f?.unit ?? null,
    period: obs.period ?? null,
    ...(list ? { list } : {}),
    as_of: obs.as_of ?? null,
    retrieved_at: obs.retrieved_at ?? null,
    method: obs.method ?? null,
    note: obs.note ?? null,
    source: src
      ? { id: src.id, name: `${src.publisher}, ${src.dataset}`, url: src.url, ...(obs.release ? { release: obs.release } : {}), ...(obs.url ? { release_url: obs.url } : {}) }
      : { id: obs.source_id },
    license: lic ? { id: lic.id, name: lic.name, url: lic.url, commercial: lic.commercial } : { id: obs.license_id },
    cite: cite(e, f, obs),
    url: pageUrl(e, obs.field_key),
  };
}

export function entitySummary(e) {
  const pick = (k) => currentValue(e.id, k);
  return {
    id: e.id, name: e.name, ...(e.former_name ? { former_name: e.former_name } : {}), kind: e.kind, region: e.region,
    iso2: e.iso2, iso3: e.iso3, gec: e.gec, capital: e.capital,
    population: pick('people.population')?.value_num ?? null,
    url: pageUrl(e),
    api: `${SITE}/v1/entities/${e.id}.json`,
  };
}

export function formatUsd(n) {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e12) return `${sign}$${(a / 1e12).toFixed(2)} trillion`;
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(1)} billion`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(1)} million`;
  return `${sign}$${Math.round(a).toLocaleString('en-US')}`;
}
export const formatNumber = (n, digits = 2) => (n == null ? '' : n.toLocaleString('en-US', { maximumFractionDigits: digits }));

// Short display of a numeric observation using its field's unit.
export function formatNum(obs, f) {
  const n = obs?.value_num;
  if (n == null) return obs?.value_text ?? '';
  const unit = obs.unit ?? f?.unit;
  if (unit === 'USD') return formatUsd(n);
  if (unit === 'level (1-4)') return `Level ${n}`;
  if (unit === 'score (0-100)') return `${formatNumber(n, 1)} out of 100`;
  if (unit === 'deaths') return `${formatNumber(n, 0)} ${n === 1 ? 'death' : 'deaths'}`;
  if (unit === 'programs') return `${formatNumber(n, 0)} ${n === 1 ? 'program' : 'programs'}`;
  if (unit === 'airports') return `${formatNumber(n, 0)} ${n === 1 ? 'airport' : 'airports'}`;
  if (unit === 'entries') return `${formatNumber(n, 0)} ${n === 1 ? 'entry' : 'entries'}`;
  if (unit === 'conflicts') return `${formatNumber(n, 0)} ${n === 1 ? 'conflict' : 'conflicts'}`;
  if (unit === 'intensity (0-2)') return ['No armed conflict', 'Minor armed conflict', 'War'][n] ?? '';
  if (unit === 'USD per month') return `${formatUsd(n)} a month`;
  if (unit === 'international $ (PPP) per month') return `${formatUsd(n)} a month (PPP)`;
  if (unit === 'hours per week') return `${formatNumber(n, 1)} hours a week`;
  if (unit === 'people') return formatNumber(n, 0);
  if (unit === 'percent of GDP') return `${formatNumber(n)}% of GDP`;
  if (unit === 'percent' || unit === 'percent of population') return `${formatNumber(n)}%`;
  if (unit?.startsWith('percent of ')) return `${formatNumber(n)}% of ${unit.slice(11)}`;
  if (unit === 'index') return formatNumber(n);
  if (unit === 'sq km') return `${formatNumber(n, 0)} sq km`;
  if (unit === 'bbl/day') return n >= 1e6 ? `${formatNumber(n / 1e6, 2)} million bbl/day` : `${formatNumber(n, 0)} bbl/day`;
  if (unit === 'Btu' || unit === 'metric tonnes') return n >= 1e6 ? `${formatNumber(n / 1e6, 1)} million ${unit}` : `${formatNumber(n)} ${unit}`;
  return `${formatNumber(n)}${unit ? ` ${unit}` : ''}`;
}

export function flagEmoji(iso2) {
  if (!iso2 || iso2.length !== 2 || iso2 === 'XK' || iso2 === 'UM') return '';
  return String.fromCodePoint(...[...iso2.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

// The headline tiles on a country page, in order. Each tile shows the first key
// in its list that has a value, so countries with fresher sources show those
// (nominal GDP from a national statistics office) and the rest fall back to the
// Factbook (GDP at PPP). Twelve tiles fill rows of 2, 3, 4 or 6 evenly.
export const KEY_FACTS = [
  { keys: ['people.population'], label: 'Population' },
  { keys: ['government.capital'], label: 'Capital', text: (e) => e.capital },
  { keys: ['geography.area'], label: 'Area' },
  { keys: ['economy.gdp_nominal', 'economy.gdp_ppp'], label: 'GDP' },
  { keys: ['economy.gdp_per_capita_nominal', 'economy.gdp_per_capita_ppp'], label: 'GDP per person' },
  { keys: ['economy.gdp_growth_real'], label: 'Real GDP growth' },
  { keys: ['economy.inflation_cpi'], label: 'Inflation' },
  { keys: ['economy.unemployment_rate'], label: 'Unemployment' },
  { keys: ['people.life_expectancy'], label: 'Life expectancy' },
  { keys: ['people.median_age'], label: 'Median age' },
  { keys: ['economy.currency', 'economy.exchange_rates'], label: 'Currency', noPeriod: true, text: (e, obs) => currencyText(obs) },
  { keys: ['derived.population_density'], label: 'Population density' },
];

// Currency name from the curated field, or the Factbook's "euros (EUR) per US dollar" line.
function currencyText(obs) {
  if (!obs?.value) return null;
  if (obs.field_key === 'economy.currency') return obs.value.text ?? null;
  const t = obs.value.items?.find((i) => /^currency$/i.test(i.label))?.text ?? '';
  const m = t.replace(/<[^>]+>/g, '').match(/^(.{2,60}?) per US dollar/);
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : null;
}

// Country names that read with "the" in a sentence ("the United States").
const THE_NAMES = /^(United States|United Kingdom|United Arab Emirates|Netherlands|Philippines|Maldives|Comoros|Seychelles|Central African Republic|Dominican Republic|Democratic Republic|Republic of|Holy See|Gaza Strip|West Bank|European Union|World)|Islands$/;
export const nameIn = (e) => (/^The /.test(e.name) ? e.name.replace(/^The /, 'the ') : THE_NAMES.test(e.name) ? `the ${e.name}` : e.name);
export const NameIn = (e) => { const n = nameIn(e); return n.charAt(0).toUpperCase() + n.slice(1); };
export const possessive = (s) => (s.endsWith('s') ? `${s}'` : `${s}'s`);

// Numbered references for a page: one per distinct source and release, in the
// order facts first cite them. Each fact links to its reference by number.
export function references(obsList) {
  const sources = getSources();
  const licenses = getLicenses();
  const refs = [];
  const index = new Map();
  for (const o of obsList) {
    const id = `${o.source_id}|${o.url ?? ''}|${o.release ?? ''}`;
    if (index.has(id)) continue;
    const s = sources.get(o.source_id);
    const ref = {
      n: refs.length + 1,
      id,
      source: s,
      license: licenses.get(o.license_id),
      title: (o.release ?? s?.dataset ?? o.source_id).replace(/,\s*released \d{1,2} \w+ \d{4}$/, ''),
      url: o.url ?? s?.url,
      as_of: o.as_of,
      retrieved_at: o.retrieved_at,
    };
    refs.push(ref);
    index.set(id, ref);
  }
  return { refs, of: (o) => index.get(`${o.source_id}|${o.url ?? ''}|${o.release ?? ''}`) };
}

export const KIND_LABEL = {
  sovereign: 'Country', dependency: 'Dependency', disputed: 'Disputed territory',
  ocean: 'Ocean', world: 'World', other: 'Other',
};
