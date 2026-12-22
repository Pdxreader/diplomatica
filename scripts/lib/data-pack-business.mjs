// Business and markets add-on of the Country Data Pack (third wave, approved 2026-12-22):
// minerals, companies and ownership, well-known country scores and internet speeds. The
// fetchers in scripts/pack-extras/ write the raw rows to exports/raw/ (git-ignored); a table
// whose raw file is missing is skipped, like the other add-ons.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const RAW = path.join(process.cwd(), 'exports/raw');
const raw = (source, file) => {
  const p = path.join(RAW, source, file);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
};

export const BUSINESS_SOURCES = {
  'usgs-mcs': { publisher: 'US Geological Survey', dataset: 'Mineral Commodity Summaries 2026 data release', url: 'https://doi.org/10.5066/P1WKQ63T', license_id: 'public-domain-us-gov', cadence: 'yearly, January or February' },
  'gleif-golden-copy': { publisher: 'Global Legal Entity Identifier Foundation (GLEIF)', dataset: 'LEI Golden Copy, Level 1 and Level 2', url: 'https://www.gleif.org/en/lei-data/gleif-golden-copy/download-the-golden-copy', license_id: 'cc0-1.0', cadence: 'three times a day' },
  'undp-hdr': { publisher: 'United Nations Development Programme', dataset: 'Human Development Report 2026, composite indices time series', url: 'https://hdr.undp.org/data-center/documentation-and-downloads', license_id: 'cc-by-3.0-igo', cadence: 'yearly; the whole series is recalculated each time' },
  'wb-wbl': { publisher: 'World Bank', dataset: 'Women, Business and the Law (Gender Statistics database)', url: 'https://datacatalog.worldbank.org/search/dataset/0038489', license_id: 'cc-by-3.0-igo', cadence: 'yearly' },
  'ti-cpi': { publisher: 'Transparency International', dataset: 'Corruption Perceptions Index 2025, time series since 2012', url: 'https://www.transparency.org/en/cpi', license_id: 'cc-by-4.0', cadence: 'yearly, January or February' },
  'mlab-ndt': { publisher: 'Measurement Lab', dataset: 'NDT speed tests, monthly country summaries', url: 'https://www.measurementlab.net/data/stats/', license_id: 'cc0-1.0', cadence: 'monthly, four to eight weeks behind' },
};
export const BUSINESS_NOTICES = [
  'Minerals: US Geological Survey, Mineral Commodity Summaries 2026 data release, doi:10.5066/P1WKQ63T. Tonnes, world shares and ranks are calculated by Diplomatica. Shares are of the world total USGS reports, which leaves out countries whose output is withheld (value_text W).',
  'Companies: GLEIF data is CC0. GLEIF does not endorse this product. An LEI is mainly needed for financial trading and reporting, so the tables do not list every company in a country and counts must not be read as the number of businesses. Sole proprietors and street addresses are left out. A registration_status of lapsed means the company has not renewed its record, so its details may be old.',
  'Human Development Index: United Nations Development Programme, Human Development Report 2026 (CC BY 3.0 IGO). Reshaped to one row per value; values are unchanged. UNDP recalculates the whole series in each report, so do not mix these values with another edition, and replace them when a new edition appears. UNDP does not endorse this product.',
  'Women, Business and the Law: World Bank (credit required; the API metadata says CC BY 3.0 IGO and the data catalog says CC BY 4.0). The World Bank does not endorse this product.',
  'Corruption Perceptions Index: Source: Transparency International, CC BY 4.0. Scores and ranks are as published and must not be changed. Scores compare over time from 2012 only. Ratings of the surveys behind the index are not included.',
  'Internet speeds: Measurement Lab NDT monthly statistics (CC0). Results describe tests that people chose to run, not every internet user. Use enough_tests to leave out months with fewer than 100 tests.',
];

export const MINERAL_COLS = ['mineral_id', 'entity_id', 'country_name', 'commodity', 'us_critical_mineral', 'measure', 'measured_as', 'year', 'value_num', 'unit', 'value_text', 'value_tonnes', 'world_share_pct', 'rank', 'value_kind', 'tags', 'is_latest', 'note', 'source_id', 'license_id'];
export const COMPANY_COLS = ['lei', 'name', 'name_latin', 'entity_id', 'legal_entity_id', 'jurisdiction', 'city', 'region_code', 'category', 'legal_form_code', 'registry_code', 'registry_number', 'founded', 'registration_status', 'updated_at', 'direct_parent_lei', 'ultimate_parent_lei', 'foreign_owned', 'source_id', 'license_id'];
export const OWNERSHIP_COLS = ['child_lei', 'parent_lei', 'relationship', 'child_entity_id', 'parent_entity_id', 'cross_border', 'start_date', 'registration_status', 'source_id', 'license_id'];
export const COMPANY_COUNT_COLS = ['entity_id', 'legal_entities', 'companies', 'funds', 'branches', 'public_bodies', 'current_records', 'with_known_parent', 'foreign_owned_entities', 'owned_abroad', 'source_id', 'license_id'];
export const SCORE_COLS = ['entity_id', 'index_name', 'score_key', 'label', 'year', 'value_num', 'unit', 'higher_is', 'rank', 'rank_of', 'tags', 'is_latest', 'edition_name', 'attribution_required', 'source_id', 'license_id'];
export const SPEED_COLS = ['entity_id', 'month', 'download_median_mbps', 'download_slow_mbps', 'download_fast_mbps', 'upload_median_mbps', 'latency_median_ms', 'latency_slow_ms', 'loss_median_pct', 'download_tests', 'upload_tests', 'enough_tests', 'is_latest', 'source_id', 'license_id'];

const TAGS = [[/^human_development\.life/, 'human development;health'], [/^human_development\.(expected|mean)_school/, 'human development;education'], [/^human_development\.gni/, 'human development;economy'], [/^human_development\.gender/, 'human development;gender'], [/^human_development\.planetary/, 'human development;climate'], [/^human_development/, 'human development'], [/^women_business_law/, 'governance;gender;labor'], [/^corruption/, 'governance;corruption']];
const maxBy = (rows, key, val) => { const m = new Map(); for (const r of rows) { const k = key(r), v = val(r); if (!m.has(k) || v > m.get(k)) m.set(k, v); } return m; };

export function mineralTable(rows) {
  const last = maxBy(rows, (r) => `${r.commodity}|${r.measure}|${r.measured_as}`, (r) => r.year);
  return rows.map((r) => ({ ...r, tags: ['minerals', ...(r.us_critical_mineral ? ['critical minerals'] : []), r.measure].join(';'), is_latest: r.year === last.get(`${r.commodity}|${r.measure}|${r.measured_as}`) }));
}

// Newest value flag, topic tags, and rank among sovereign states within each year (1 = best;
// none for neutral indicators; Transparency International's own published rank is kept as is).
export function scoreTable(rows, { sovereign, noAttribution = new Set() }) {
  const last = maxBy(rows, (r) => `${r.entity_id}|${r.score_key}`, (r) => r.year);
  const groups = new Map();
  for (const r of rows) {
    if (!sovereign.has(r.entity_id) || r.higher_is === 'neutral' || r.source_id === 'ti-cpi') continue;
    const k = `${r.score_key}|${r.year}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const rank = new Map();
  for (const g of groups.values()) {
    g.sort((a, b) => (g[0].higher_is === 'worse' ? a.value_num - b.value_num : b.value_num - a.value_num));
    g.forEach((r, i) => rank.set(r, [i && r.value_num === g[i - 1].value_num ? rank.get(g[i - 1])[0] : i + 1, g.length]));
  }
  return rows.map((r) => ({ ...r, rank: rank.get(r)?.[0] ?? r.published_rank ?? null, rank_of: rank.get(r)?.[1] ?? null, tags: TAGS.find(([re]) => re.test(r.score_key))?.[1] ?? null, is_latest: r.year === last.get(`${r.entity_id}|${r.score_key}`), attribution_required: !noAttribution.has(r.license_id) }))
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.score_key.localeCompare(b.score_key) || a.year - b.year);
}

export function companyCounts(companies, ownership) {
  const by = new Map();
  const get = (id) => { if (!by.has(id)) by.set(id, { entity_id: id, legal_entities: 0, companies: 0, funds: 0, branches: 0, public_bodies: 0, current_records: 0, with_known_parent: 0, foreign_owned_entities: 0, owned_abroad: 0, source_id: 'gleif-golden-copy', license_id: 'cc0-1.0' }); return by.get(id); };
  for (const c of companies) {
    if (!c.entity_id) continue;
    const o = get(c.entity_id);
    o.legal_entities++;
    o[{ general: 'companies', fund: 'funds', branch: 'branches' }[c.category] ?? 'public_bodies']++;
    if (c.registration_status === 'issued') o.current_records++;
    if (c.direct_parent_lei || c.ultimate_parent_lei) o.with_known_parent++;
    if (c.foreign_owned) o.foreign_owned_entities++;
  }
  // Entities in other places whose direct or ultimate parent sits here, each counted once.
  const abroad = new Map();
  for (const r of ownership) if (r.cross_border && /^(direct|ultimate)_parent$/.test(r.relationship)) { if (!abroad.has(r.parent_entity_id)) abroad.set(r.parent_entity_id, new Set()); abroad.get(r.parent_entity_id).add(r.child_lei); }
  for (const [id, s] of abroad) get(id).owned_abroad = s.size;
  return [...by.values()].sort((a, b) => a.entity_id.localeCompare(b.entity_id));
}

// The company rows are kept as gzipped shards of arrays (see scripts/pack-extras/companies.mjs).
export function readShards(kind, cols) {
  const dir = path.join(RAW, 'companies');
  if (!fs.existsSync(path.join(dir, 'meta.json'))) return null;
  const rows = [];
  const own = cols.slice(0, -2);
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith(`${kind}-`)).sort()) for (const l of zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString('utf8').split('\n')) {
    if (!l) continue;
    const v = JSON.parse(l), o = {};
    own.forEach((c, i) => { o[c] = v[i]; });
    o.source_id = 'gleif-golden-copy'; o.license_id = 'cc0-1.0';
    rows.push(o);
  }
  return rows;
}

export function businessTables({ entities, noAttribution }) {
  const t = [];
  const sovereign = new Set(entities.filter((e) => e.kind === 'sovereign').map((e) => e.id));
  const min = raw('minerals', 'minerals.json');
  if (min) t.push({ name: 'minerals', file: 'minerals', addon: 'business', columns: MINERAL_COLS, rows: mineralTable(min.rows), primaryKey: ['mineral_id'], foreignKeys: ['entity_id'], title: 'Minerals by country', description: 'Production, capacity and reserves of 90 minerals by country (2024 and 2025), from USGS, with the US critical minerals flag, tonnes, share of the world total and rank.', retrieved: min.retrieved_at });
  const companies = readShards('companies', COMPANY_COLS);
  if (companies) {
    const ownership = readShards('ownership', OWNERSHIP_COLS);
    t.push({ name: 'companies', file: 'companies', addon: 'business', columns: COMPANY_COLS, rows: companies, primaryKey: ['lei'], foreignKeys: ['entity_id'], title: 'Companies and other legal entities', description: 'Every active legal entity with an LEI (companies, funds, branches and public bodies; no sole proprietors): name, place, legal form, local register number, founding date, record status and parent companies.' });
    t.push({ name: 'company_ownership', file: 'company-ownership', addon: 'business', columns: OWNERSHIP_COLS, rows: ownership, primaryKey: ['child_lei', 'relationship', 'parent_lei'], title: 'Company ownership', description: 'Who owns whom: direct and ultimate parents, fund managers, umbrella and master funds and head offices, with the place of each side and a cross-border flag.' });
    t.push({ name: 'companies_by_country', file: 'companies-by-country', addon: 'business', columns: COMPANY_COUNT_COLS, rows: companyCounts(companies, ownership), primaryKey: ['entity_id'], foreignKeys: ['entity_id'], title: 'Legal entities by country', description: 'Entities with an LEI in each place by type, how many are foreign-owned, and how many entities abroad have a parent there. LEI coverage differs by country, so this is not a count of all businesses.' });
  }
  const sc = raw('country-scores', 'scores.json');
  if (sc) t.push({ name: 'country_scores', file: 'country-scores', addon: 'business', columns: SCORE_COLS, rows: scoreTable(sc.rows, { sovereign, noAttribution }), primaryKey: ['entity_id', 'score_key', 'year'], foreignKeys: ['entity_id'], title: 'Country scores', description: `${[...new Set(sc.rows.map((r) => r.index_name))].join('; ')}: every score and its parts, one row per place, indicator and year, with rank among sovereign states and the edition each value comes from.`, retrieved: sc.retrieved_at });
  const sp = raw('internet-speeds', 'speeds.json');
  if (sp) {
    const last = maxBy(sp.rows, (r) => r.entity_id, (r) => r.month);
    t.push({ name: 'internet_speeds', file: 'internet-speeds', addon: 'business', columns: SPEED_COLS, rows: sp.rows.map((r) => ({ ...r, is_latest: r.month === last.get(r.entity_id) })), primaryKey: ['entity_id', 'month'], foreignKeys: ['entity_id'], title: 'Internet speeds by month', description: 'Median, slow-end and fast-end download speed, upload speed, latency and packet loss by place and month since January 2020, from Measurement Lab speed tests, with the number of tests.', retrieved: sp.retrieved_at });
  }
  return t;
}
