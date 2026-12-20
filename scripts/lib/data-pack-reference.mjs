// Reference add-on of the Country Data Pack (second wave, approved 2026-12-20): travel
// advisory history, airports, alliance and group memberships, regional holiday calendars and
// the 1990-2025 Factbook history. The first four are read from data the site already holds;
// the Factbook history needs `npm run fetch:pack-extras -- factbook-history` first.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const json = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const dirJson = (d) => (exists(d) ? fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.json')).sort().map((f) => json(`${d}/${f}`)) : []);

// Source rows for the sources table, from each dataset's own source.json.
export function referenceSource(id) {
  if (id === 'cia-factbook-archive') return { publisher: 'Central Intelligence Agency, via the MilkMp structured archive', dataset: 'The World Factbook, every edition 1990 to 2025', url: 'https://github.com/MilkMp/CIA-World-Factbooks-Archive-1990-2025', license_id: 'public-domain-us-gov', cadence: 'frozen (the Factbook ended in February 2026)' };
  if (id === 'diplomatica-groups') return { publisher: 'Diplomatica, from Wikidata and official member lists', dataset: 'Alliance and group memberships (data/groups.json)', url: 'https://diplomatica.io/groups/', license_id: 'cc0-1.0', cadence: 'monthly' };
  const p = `datasets/${id}/source.json`;
  if (!exists(p)) return null;
  const s = json(p);
  return { publisher: s.publisher, dataset: s.dataset, url: s.url, license_id: s.license_id, cadence: s.cadence };
}

export const ADVISORY_COLS = ['entity_id', 'issuer', 'issued_at', 'retrieved_at', 'level_native', 'level_norm', 'regional', 'level_text', 'url', 'source_id', 'license_id'];
export const AIRPORT_COLS = ['entity_id', 'ident', 'iata', 'icao', 'name', 'type', 'scheduled', 'city', 'region', 'latitude', 'longitude', 'elevation_ft', 'runway_ft', 'source_id', 'license_id'];
export const MEMBER_COLS = ['group_slug', 'group_name', 'group_full_name', 'group_kind', 'entity_id', 'member_since', 'checked_count', 'evidence', 'source_id', 'license_id'];
export const REGION_HOLIDAY_COLS = ['entity_id', 'region_code', 'region_name', 'date', 'change', 'kind', 'name', 'local_name', 'holiday_id', 'weekend', 'status', 'release', 'source_id', 'license_id'];
export const HISTORY_COLS = ['row_id', 'entity_id', 'cia_code', 'edition', 'category', 'field', 'field_original', 'content', 'source_id', 'license_id'];

// Every advisory snapshot we have kept, from issuers whose terms allow resale.
export function advisoryRows(histories, commercialOk) {
  const out = [];
  for (const h of histories) for (const s of h.snapshots ?? []) {
    if (!commercialOk(s.license_id)) continue;
    out.push({ entity_id: h.entity_id, issuer: s.issuer, issued_at: s.issued_at ?? null, retrieved_at: s.retrieved_at, level_native: s.level_native ?? null, level_norm: s.level_norm ?? null, regional: !!s.regional, level_text: s.level_text ?? null, url: s.url ?? null, source_id: s.source_id, license_id: s.license_id });
  }
  return out.sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.issuer.localeCompare(b.issuer) || String(a.retrieved_at).localeCompare(String(b.retrieved_at)));
}

export function airportRows(file) {
  const out = [];
  for (const [entity_id, p] of Object.entries(file.places ?? {})) for (const a of p.airports ?? []) {
    out.push({ entity_id, ident: a.ident, iata: a.iata ?? null, icao: a.icao ?? null, name: a.name, type: a.type, scheduled: !!a.scheduled, city: a.city ?? null, region: a.region ?? null, latitude: a.lat ?? null, longitude: a.lon ?? null, elevation_ft: a.elevation_ft ?? null, runway_ft: a.runway_ft ?? null, source_id: 'ourairports', license_id: file.license_id ?? 'public-domain-dedication' });
  }
  return out.sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.ident.localeCompare(b.ident));
}

// Memberships only for groups whose member count matches the official count a person checked
// (the same rule the site uses before it publishes a group page).
export function membershipRows(groups, observations) {
  const members = new Map();
  for (const o of observations) for (const it of o.value?.items ?? []) {
    if (!members.has(it.slug)) members.set(it.slug, []);
    members.get(it.slug).push({ entity_id: o.entity_id, since: it.since ?? null });
  }
  const out = [];
  for (const g of groups) {
    const m = members.get(g.slug) ?? [];
    if (m.length !== Number(g.expected)) continue;
    const ev = new Map((g.joined ?? []).map((j) => [j.id, j.evidence]));
    for (const x of m) out.push({ group_slug: g.slug, group_name: g.name, group_full_name: g.full_name, group_kind: g.kind, entity_id: x.entity_id, member_since: x.since, checked_count: Number(g.expected), evidence: ev.get(x.entity_id) ?? null, source_id: 'diplomatica-groups', license_id: 'cc0-1.0' });
  }
  return out.sort((a, b) => a.group_slug.localeCompare(b.group_slug) || String(a.member_since).localeCompare(String(b.member_since)) || a.entity_id.localeCompare(b.entity_id));
}

// State and province calendars as differences from the national calendar: holidays added or
// removed, plus a different weekend where a region has one.
export function regionHolidayRows(files) {
  const out = [];
  for (const f of files) for (const s of f.subdivisions ?? []) {
    const base = { entity_id: f.entity_id, region_code: s.iso_3166_2 ?? `${f.iso2}-${s.code}`, region_name: s.name, weekend: s.weekend ? s.weekend.join(';') : null, status: f.status ?? null, release: f.release ?? null, source_id: f.source_id, license_id: f.license_id };
    for (const [change, list] of [['add', s.add], ['remove', s.remove]]) for (const h of list ?? []) {
      out.push({ ...base, date: h.date, change, kind: h.kind ?? null, name: h.name ?? null, local_name: h.local_name ?? null, holiday_id: h.holiday_id ?? null });
    }
    if (s.weekend && !(s.add?.length || s.remove?.length)) out.push({ ...base, date: null, change: 'weekend', kind: null, name: null, local_name: null, holiday_id: null });
  }
  return out.sort((a, b) => a.region_code.localeCompare(b.region_code) || String(a.date).localeCompare(String(b.date)) || a.change.localeCompare(b.change));
}

// Factbook history rows written by scripts/pack-extras/factbook-history.mjs, one edition file at a time.
// (Read here, not imported from the fetcher, so the site build does not bundle the fetcher.)
export function readHistoryRows() {
  const dir = path.join(ROOT, 'exports/raw/factbook-history');
  if (!fs.existsSync(path.join(dir, 'meta.json'))) return null;
  const rows = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^rows-\d{4}\.jsonl\.gz$/.test(x)).sort()) {
    for (const l of zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString('utf8').split('\n')) if (l) rows.push(JSON.parse(l));
  }
  return rows;
}

export function referenceTables({ commercialOk, withHistory = true }) {
  const t = [];
  const adv = advisoryRows(dirJson('data/advisories/history'), commercialOk);
  if (adv.length) t.push({ name: 'travel_advisories', file: 'travel-advisory-history', addon: 'reference', columns: ADVISORY_COLS, rows: adv, primaryKey: ['entity_id', 'issuer', 'retrieved_at', 'issued_at'], foreignKeys: ['entity_id'], title: 'Travel advisory history', description: 'Every travel advisory level we have recorded from the US, UK, Canadian, Japanese, Dutch, New Zealand, French and Taiwanese governments, with the issuer\'s own level, a common 1-4 level, whether it covers only part of the country, and the date issued.' });
  if (exists('datasets/ourairports/airports.json')) {
    const ap = json('datasets/ourairports/airports.json');
    t.push({ name: 'airports', file: 'airports', addon: 'reference', columns: AIRPORT_COLS, rows: airportRows(ap), primaryKey: ['ident'], foreignKeys: ['entity_id'], title: 'Airports', description: 'Large and medium airports plus smaller airports, heliports and seaplane bases with scheduled flights, from OurAirports: codes, type, city, coordinates, elevation and longest runway.', retrieved: ap.retrieved_at });
  }
  const mem = membershipRows(json('data/groups.json'), dirJson('datasets/wikidata-groups/observations').flat());
  if (mem.length) t.push({ name: 'memberships', file: 'alliance-memberships', addon: 'reference', columns: MEMBER_COLS, rows: mem, primaryKey: ['group_slug', 'entity_id'], foreignKeys: ['entity_id'], title: 'Alliance and group memberships', description: 'Full members of NATO, the EU, BRICS, OPEC, ASEAN, the African Union and 11 other groups, with join dates. A group is included only when its member count matches the official list.' });
  const reg = regionHolidayRows(dirJson('datasets/public-holidays/subdivisions'));
  if (reg.length) t.push({ name: 'regional_holidays', file: 'regional-holidays', addon: 'reference', columns: REGION_HOLIDAY_COLS, rows: reg, primaryKey: ['region_code', 'date', 'change', 'holiday_id'], foreignKeys: ['entity_id'], title: 'Regional holiday calendars', description: 'How each state or province calendar differs from its national calendar (2025 to 2028): holidays added or removed and regional weekends. Combine with business_days for a full regional calendar.' });
  const hist = withHistory ? readHistoryRows() : null;
  if (hist?.length) t.push({ name: 'factbook_history', file: 'factbook-history', addon: 'reference', columns: HISTORY_COLS, rows: hist, primaryKey: ['row_id'], foreignKeys: ['entity_id'], title: 'Factbook history, 1990 to 2025', description: 'Every field of every CIA World Factbook edition from 1990 to 2025, one row per place, edition and field, with the field name made consistent across editions and the original name kept.' });
  return t;
}
