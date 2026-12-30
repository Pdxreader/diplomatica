// The planned bulk data license (/bulk-data-license/): which facts could be sold as
// files, worked out from the same license gate as scripts/build-data-pack.mjs (only rows whose
// license says commercial "yes" in data/licenses.json), plus the picture on the page.
// Prices on the page are placeholders: nothing is for sale until the company, written
// license terms and billing exist (see docs/bulk-data-license.md).
import fs from 'node:fs';
import path from 'node:path';
import { getLicenses, getSources, getEntities } from './data.js';
import { exportable } from '../../scripts/lib/export.mjs';
import { assemblePack, datapackage } from '../../scripts/lib/data-pack-repo.mjs';
import { referenceTables } from '../../scripts/lib/data-pack-reference.mjs';
import { PLANS as API_PLANS } from './plans.js';
import { toCsv, OBS_COLUMNS, CHANGE_COLUMNS } from '../../scripts/lib/data-pack.mjs';

export const BULK_PATH = '/bulk-data-license/';
export const BULK_SAMPLE_PATH = '/bulk-data-license-sample.csv';
export const BULK_IMAGE_PATH = '/media/data/resale-safe-country-data-by-source.svg';
export const BULK_CARD = 'bulk-data-license';
// The pack's build date (its version in the free schema).
export const BULK_MODIFIED = '2026-12-24';
// When the page's own text or prices last changed.
export const BULK_PAGE_MODIFIED = '2026-12-30';
// Countries in the free sample file: four continents, all with a full set of fields.
export const SAMPLE_IDS = ['japan', 'germany', 'brazil', 'kenya'];

// Launch prices in US dollars (Jed, 2026-12-30: drop the $5,000-$25,000 Company plan and lead
// with small offers for AI builder teams). `per` is once, month or year; Builder is the API
// plan sold on /pricing/, so its price comes from src/lib/plans.js. The
// page is still Coming soon with no way to buy. With PRICES_PUBLIC false it shows
// "Coming soon" in place of these numbers.
export const PRICES_PUBLIC = true;
export const PLANS = [
  { id: 'starter', from: 199, to: 199, per: 'once' },
  { id: 'builder', from: API_PLANS.builder.price.monthly, to: API_PLANS.builder.price.monthly, per: 'month', path: '/pricing/' },
  { id: 'team', from: 500, to: 2000, per: 'year' },
  { id: 'custom', from: null, to: null },
];
export const planPrice = (id) => PLANS.find((p) => p.id === id).from;

// Sources we chose not to carry at all, because their terms forbid resale or ask for
// share-alike (data scope spec, license verdicts checked 2026-12-02 and 2026-12-08).
export const NOT_CARRIED = ['Freedom House', 'WHO', 'ITU', 'IMF', 'UN Comtrade', 'V-Dem', 'UNESCO UIS', 'FAOSTAT'];

const ROOT = process.cwd();
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
// Licenses that ask for nothing (public domain, CC0): no attribution line needed.
// Short names for the chart, where source.json's short_name is missing or too vague.
const SHORT = { 'cia-factbook-final': 'CIA World Factbook, final edition', 'wb-wdi': 'World Bank WDI', 'wb-wgi': 'World Bank WGI', 'ucdp-orgvio-cy': 'UCDP organized violence', 'usda-psd': 'USDA crops and food trade', 'public-holidays': 'python-holidays calendars', 'diplomatica-derived': 'Diplomatica derived indicators', 'un-wpp': 'UN World Population Prospects', 'iana-tz': 'IANA time zones', 'ilo-ilostat': 'ILO ILOSTAT' };
const NO_CONDITIONS = new Set(['public-domain-us-gov', 'cc0-1.0', 'public-domain-dedication', 'public-domain-iana-tz', 'public-domain-prc-official', 'public-domain']);

let cache;
function allRows() {
  const rows = [];
  for (const [id, s] of getSources()) {
    const base = path.join('datasets', s.dir);
    if (fs.existsSync(path.join(ROOT, base, 'observations.json'))) rows.push(...readJson(`${base}/observations.json`));
    const dir = path.join(ROOT, base, 'observations');
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) rows.push(...readJson(`${base}/observations/${f}`));
  }
  return rows;
}

// Counts for the page: rows, places, fields, years, sources in the pack, and what the
// gate leaves out (by license).
export function bulkPack() {
  if (cache) return cache;
  const licenses = getLicenses();
  const { kept, refused } = exportable(allRows(), licenses);
  const places = new Set(), fields = new Set(), bySource = new Map();
  let minYear = Infinity, maxYear = -Infinity, open = 0;
  for (const r of kept) {
    places.add(r.entity_id); fields.add(r.field_key);
    bySource.set(r.source_id, (bySource.get(r.source_id) ?? 0) + 1);
    if (NO_CONDITIONS.has(r.license_id)) open++;
    const y = Number(String(r.period ?? '').slice(0, 4));
    if (r.value_num != null && y >= 1900 && y <= 2100) { minYear = Math.min(minYear, y); maxYear = Math.max(maxYear, y); }
  }
  const sources = [...bySource].map(([id, rows]) => {
    const s = getSources().get(id) ?? {};
    const lic = licenses.get(s.license_id) ?? {};
    return { id, rows, short: SHORT[id] ?? s.short_name ?? s.publisher ?? id, publisher: s.publisher ?? id, dataset: s.dataset ?? '', url: s.url, license: lic.name ?? s.license_id, licenseUrl: lic.url, open: NO_CONDITIONS.has(s.license_id) };
  }).sort((a, b) => b.rows - a.rows || a.publisher.localeCompare(b.publisher));
  const left = (id) => refused[id] ?? 0;
  cache = {
    rows: kept.length, places: Math.min(places.size, getEntities().length), fields: fields.size, sources, minYear, maxYear,
    openShare: kept.length ? open / kept.length : 0,
    leftOut: { thirdParty: left('wdi-third-party'), wikidata: left('cc0-community'), news: left('facts-cited'), total: Object.values(refused).reduce((a, b) => a + b, 0) },
    kept,
  };
  return cache;
}

// The free sample: every resale-safe row for a few countries, CSV with license and citation columns.
// The free sample: every pack row for a few countries, in exactly the pack's observations
// format (row_id, tags, audience, quality flags, source and license columns).
export function bulkSampleCsv() {
  const ids = new Set(SAMPLE_IDS);
  return toCsv(OBS_COLUMNS, bulkTable('observations').rows.filter((r) => ids.has(r.entity_id)));
}

// ---- The pack's tables (scripts/lib/data-pack-repo.mjs), built once per site build ----
export const BULK_SCHEMA_PATH = '/bulk-data-license-datapackage.json';
let tables;
export const bulkTables = () => (tables ??= assemblePack({ buildDate: BULK_MODIFIED, withExtras: false }));
export const bulkTable = (name) => bulkTables().tables.find((t) => t.name === name);
// File cards on the page, in this order; `id` picks the text in src/i18n/bulk-license/.
export const BULK_FILES = ['countries', 'fields', 'sources', 'observations', 'latest', 'latest_wide', 'country_year', 'regional_averages', 'business_days', 'changes', 'docs'];
export function bulkFiles() {
  return BULK_FILES.map((id) => {
    const t = bulkTable(id);
    if (t) return { id, file: t.file, rows: t.rows.length, columns: t.columns.length, formats: t.jsonl ? ['CSV', 'Parquet', 'JSONL'] : ['CSV', 'Parquet'] };
    if (id === 'changes') return { id, file: 'changes-since-last', rows: null, columns: CHANGE_COLUMNS.length, formats: ['CSV'] };
    return { id, file: 'datapackage', rows: null, columns: null, formats: ['JSON', 'MD'] };
  });
}
// Add-ons (scripts/lib/data-pack-extras.mjs): the page shows counts from the committed
// summary only; the add-on data is never part of the site build.
export const BULK_ADDONS = [
  ['security', [['sanctions', 'sanctions'], ['events', 'conflict-events'], ['arms', 'arms-sales'], ['aid', 'foreign-aid'], ['ports', 'ports']]],
  ['reference', [['advisories', 'ref:travel_advisories'], ['airports', 'ref:airports'], ['memberships', 'ref:memberships'], ['regions', 'ref:regional_holidays'], ['history', 'factbook-history']]],
  ['business', [['minerals', 'minerals'], ['companies', 'companies'], ['scores', 'country-scores'], ['speeds', 'internet-speeds'], ['taxes', 'tax-rates'], ['energy', 'energy'], ['contracts', 'contract-awards']]],
  ['ai', [['grounding', null]]],
];
export function bulkAddons() {
  const sum = fs.existsSync(path.join(ROOT, 'data/pack-extras-summary.json')) ? readJson('data/pack-extras-summary.json').addons : {};
  const chunks = () => { const p = bulkTables(); return new Set(p.tables.find((t) => t.name === 'latest').rows.map((r) => `${r.entity_id}|${r.category}`)).size; };
  // The reference tables built from site data are counted here; the Factbook history (a
  // download) is counted in the summary, like the other fetched add-ons.
  const lic = getLicenses();
  const ref = new Map(referenceTables({ commercialOk: (id) => lic.get(id)?.commercial === 'yes', withHistory: false }).map((t) => [`ref:${t.name}`, t.rows.length]));
  const rows = (key) => (key == null ? chunks() : key.startsWith('ref:') ? ref.get(key) ?? null : sum[key]?.rows ?? null);
  return BULK_ADDONS.map(([group, items]) => ({ group, items: items.map(([id, key]) => ({ id, rows: rows(key) })) }));
}

// The free schema: the pack's Frictionless descriptor with row counts, without the data.
export const bulkDatapackage = () => datapackage(bulkTables(), { version: BULK_MODIFIED.replace(/-/g, '.') });

// ---- The picture: rows in the resale-safe pack by source ---------------------------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const TOP_N = 10, W = 1000, ROW = 34, TOP = 104;
const H = TOP + (TOP_N + 2) * ROW + 74;
const n = (x) => x.toLocaleString('en-US');

export const bulkImage = () => ({
  path: BULK_IMAGE_PATH, width: W, height: H,
  name: 'Resale-safe country data by source',
  alt: 'Bar chart of the facts in the planned Diplomatica bulk data pack, by source: the CIA World Factbook final edition first, then UCDP conflict data, World Bank indicators, USDA crop data and others, with a grey bar for the rows left out because their license does not allow resale.',
  caption: 'Resale-safe country data by source',
});

export function bulkSvg() {
  const p = bulkPack();
  const top = p.sources.slice(0, TOP_N);
  const rest = p.sources.slice(TOP_N);
  const bars = [...top.map((s) => ({ label: s.short.length > 44 ? `${s.short.slice(0, 42)}…` : s.short, rows: s.rows, cls: s.open ? 'pd' : 'by' })),
    { label: `${rest.length} other sources`, rows: rest.reduce((a, s) => a + s.rows, 0), cls: 'by' },
    { label: 'Left out (license does not allow resale)', rows: p.leftOut.total, cls: 'out' }];
  const max = Math.max(...bars.map((b) => b.rows));
  const X = 400, BW = W - X - 110;
  const rows = bars.map((b, i) => {
    const y = TOP + i * ROW, w = Math.max(2, Math.round((b.rows / max) * BW));
    return `<text class="l" x="${X - 12}" y="${y + 18}" text-anchor="end">${esc(b.label)}</text><rect class="${b.cls}" x="${X}" y="${y + 4}" width="${w}" height="20" rx="3"/><text class="v" x="${X + w + 8}" y="${y + 19}">${n(b.rows)}</text>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Resale-safe country data by source</title>
<desc id="d">${esc(`${n(p.rows)} facts on ${p.places} places from ${p.sources.length} sources whose licenses allow resale. ${bars.map((b) => `${b.label}: ${n(b.rows)}`).join('; ')}.`)}</desc>
<style>
.bg{fill:#fbfaf7}.h{font:700 24px ${FONT};fill:#0b2f33}.s{font:15px ${FONT};fill:#4a5a5c}.l{font:14px ${FONT};fill:#1d2b2d}.v{font:600 13px ${FONT};fill:#1d2b2d}
.pd{fill:#0e5a63}.by{fill:#5aa9ae}.out{fill:#b9c2c9}.f{font:13px ${FONT};fill:#4a5a5c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.h{fill:#eef3f3}.s,.f{fill:#a9b6b8}.l,.v{fill:#dfe7e8}.pd{fill:#5aa9ae}.by{fill:#2f6f74}.out{fill:#5b6468}}
</style>
<rect class="bg" width="${W}" height="${H}"/>
<text class="h" x="24" y="40">Resale-safe country data by source</text>
<text class="s" x="24" y="66">${esc(`${n(p.rows)} facts on ${p.places} places, ${p.minYear} to ${p.maxYear}, from ${p.sources.length} sources whose licenses allow resale`)}</text>
<rect class="pd" x="24" y="80" width="14" height="14" rx="2"/><text class="f" x="44" y="92">Public domain or CC0</text>
<rect class="by" x="200" y="80" width="14" height="14" rx="2"/><text class="f" x="220" y="92">Open license with attribution (CC BY, OGL)</text>
<rect class="out" x="520" y="80" width="14" height="14" rx="2"/><text class="f" x="540" y="92">Left out</text>
${rows}
<text class="f" x="24" y="${H - 38}">Only licenses that allow commercial use go in. Left out: Wikidata, news-reported facts, and World Bank series compiled by IMF, ITU, WHO and others.</text>
<text class="f" x="24" y="${H - 16}">Diplomatica, CC BY 4.0 · Data: each source under its own license, listed at diplomatica.io/bulk-data-license/</text>
</svg>`;
}

// ---- The second picture: what rows in the pack look like (real rows for Japan) -------
export const BULK_ROWS_IMAGE_PATH = '/media/data/country-data-pack-sample-rows-japan.svg';
export const BULK_HERO = { path: '/media/bulk/diplomatica-country-data-pack-box.webp', small: '/media/bulk/diplomatica-country-data-pack-box-600.webp', width: 1200, height: 800 };
const ROW_PICKS = [['people.population', 'cia-factbook-final'], ['people.median_age', 'un-wpp'], ['economy.gdp_nominal', 'cia-factbook-final'], ['economy.minimum_wage_monthly_usd', 'ilo-ilostat'], ['agriculture.rice_production', 'usda-psd'], ['agriculture.barley_production', 'usda-psd'], ['conflict.deaths_total', 'ucdp-orgvio-cy'], ['geography.coastline', 'cia-factbook-final']];
const RW = 1000, RH = 140, RR = 40;

export function bulkRows() {
  const latest = new Map();
  for (const r of bulkPack().kept) {
    if (r.entity_id !== 'japan' || r.value_num == null) continue;
    const k = `${r.field_key}|${r.source_id}`;
    if (!latest.has(k) || String(r.period ?? '') > String(latest.get(k).period ?? '')) latest.set(k, r);
  }
  return ROW_PICKS.map(([f, s]) => latest.get(`${f}|${s}`)).filter(Boolean).slice(0, 7);
}

export const bulkRowsImage = () => ({
  path: BULK_ROWS_IMAGE_PATH, width: RW, height: RH + bulkRows().length * RR + 30,
  name: 'Sample rows from the Country Data Pack: Japan',
  alt: 'Table of real rows from the planned Diplomatica Country Data Pack for Japan, one fact per row, each with its field key, value, unit, period, source and license.',
  caption: 'Sample rows from the Country Data Pack: Japan',
});

export function bulkRowsSvg() {
  const rows = bulkRows();
  const H = RH + rows.length * RR + 30;
  const cols = [['field_key', 24], ['value', 300], ['unit', 450], ['period', 590], ['source_id', 670], ['license_id', 830]];
  const val = (r) => Number(r.value_num).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const cell = (r, c) => (c === 'value' ? val(r) : c === 'unit' ? String(r.unit ?? '').slice(0, 20) : String(r[c] ?? ''));
  const body = rows.map((r, i) => {
    const y = RH + i * RR;
    return `<rect class="${i % 2 ? 'z' : 'y'}" x="12" y="${y - 26}" width="${RW - 24}" height="${RR}" rx="4"/>${cols.map(([c, x]) => `<text class="${c === 'license_id' ? 'lic' : c === 'value' ? 'num' : 'td'}" x="${x}" y="${y}">${esc(cell(r, c))}</text>`).join('')}`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${RW} ${H}" width="${RW}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Sample rows from the Country Data Pack: Japan</title>
<desc id="d">${esc(rows.map((r) => `${r.field_key} ${val(r)} ${r.unit ?? ''} (${r.period}), ${r.source_id}, ${r.license_id}`).join('; '))}.</desc>
<style>
.bg{fill:#0e1518}.h{font:700 22px ${FONT};fill:#f8f6f1}.s{font:14px ${FONT};fill:#9fb3b5}.th{font:600 12px ui-monospace,Menlo,Consolas,monospace;fill:#6cc3c9;letter-spacing:.06em}
.td{font:13px ui-monospace,Menlo,Consolas,monospace;fill:#dfe7e8}.num{font:600 13px ui-monospace,Menlo,Consolas,monospace;fill:#f3d9a4}.lic{font:13px ui-monospace,Menlo,Consolas,monospace;fill:#9fcfd2}
.y{fill:#13282c}.z{fill:#0f1f22}.f{font:12px ${FONT};fill:#7d969a}
</style>
<rect class="bg" width="${RW}" height="${H}" rx="14"/>
<text class="h" x="24" y="40">observations.csv · Japan</text>
<text class="s" x="24" y="64">Real rows from the planned pack: one fact per row, with its period, source and license</text>
${cols.map(([c, x]) => `<text class="th" x="${x}" y="${RH - 44}">${c}</text>`).join('')}
${body}
<text class="f" x="24" y="${H - 18}">Diplomatica, CC BY 4.0 · Data: CIA World Factbook (public domain), UN WPP (CC BY 3.0 IGO), ILO, USDA, UCDP (CC BY 4.0) · diplomatica.io/bulk-data-license/</text>
</svg>`;
}

// ---- The third picture: how the pack's tables join (real row counts) ---------------
export const BULK_DIAGRAM_PATH = '/media/data/country-data-pack-tables-diagram.svg';
const DW = 1000, DH = 600;
export const bulkDiagramImage = () => ({
  path: BULK_DIAGRAM_PATH, width: DW, height: DH,
  name: 'How the tables in the Country Data Pack fit together',
  alt: 'Diagram of the ten tables in the planned Diplomatica Country Data Pack: the fact table in the middle joins the country code lookup by place id and the field catalog by field key, with latest values, one row per country, country by year, regional averages and business days around them, and the change file and docs below.',
  caption: 'How the tables in the Country Data Pack fit together',
});
export function bulkDiagramSvg() {
  const f = new Map(bulkFiles().map((x) => [x.id, x]));
  const rows = (id) => (f.get(id)?.rows != null ? `${n(f.get(id).rows)} rows` : 'every release');
  const BH = 66;
  // [id, label, x, y, joins on, main, width]
  const boxes = [
    ['observations', 'observations', 375, 262, null, true, 250],
    ['countries', 'countries', 40, 262, 'entity_id', false, 250],
    ['fields', 'fields', 710, 262, 'field_key', false, 250],
    ['latest', 'latest', 40, 112, 'row_id', false, 250],
    ['latest_wide', 'latest-wide', 375, 112, 'entity_id', false, 250],
    ['country_year', 'country-year', 710, 112, 'entity_id', false, 250],
    ['regional_averages', 'regional-averages', 40, 412, 'field_key', false, 215],
    ['sources', 'sources', 271, 412, 'source_id', false, 215],
    ['changes', 'changes-since-last', 502, 412, 'row_id', false, 215],
    ['business_days', 'business-days', 733, 412, 'entity_id', false, 227],
  ];
  const c = (b) => [b[2] + b[6] / 2, b[3] + BH / 2];
  const [cx, cy] = c(boxes[0]);
  const lines = boxes.slice(1).map((b) => {
    const [x, y] = c(b);
    const mx = (x + cx) / 2, my = (y + cy) / 2;
    return `<line class="ln" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><rect class="kb" x="${mx - 38}" y="${my - 11}" width="76" height="20" rx="10"/><text class="k" x="${mx}" y="${my + 4}" text-anchor="middle">${b[4]}</text>`;
  }).join('\n');
  const box = (b) => `<rect class="${b[5] ? 'bx main' : 'bx'}" x="${b[2]}" y="${b[3]}" width="${b[6]}" height="${BH}" rx="12"/><text class="fn" x="${b[2] + 18}" y="${b[3] + 28}">${b[1]}</text><text class="rc" x="${b[2] + 18}" y="${b[3] + 50}">${rows(b[0])}</text>`;
  const docs = ['datapackage.json', 'LICENSES.md', 'README.md', 'CHANGELOG.md', 'RELEASE.json', 'SHA256SUMS'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DW} ${DH}" width="${DW}" height="${DH}" role="img" aria-labelledby="t d">
<title id="t">How the tables in the Country Data Pack fit together</title>
<desc id="d">${esc(boxes.map((b) => `${b[1]}: ${rows(b[0])}${b[4] ? `, joins observations on ${b[4]}` : ''}`).join('; '))}; docs: ${docs.join(', ')}.</desc>
<style>
.bg{fill:#0e1518}.h{font:700 22px ${FONT};fill:#f8f6f1}.s{font:14px ${FONT};fill:#9fb3b5}
.bx{fill:#13282c;stroke:#2b4a4f;stroke-width:1.5}.main{fill:#163a3f;stroke:#6cc3c9;stroke-width:2.5}
.fn{font:600 17px ui-monospace,Menlo,Consolas,monospace;fill:#f8f6f1}.rc{font:14px ${FONT};fill:#f3d9a4}
.ln{stroke:#3d6a70;stroke-width:2;stroke-dasharray:5 5}.kb{fill:#0e1518;stroke:#3d6a70}.k{font:11px ui-monospace,Menlo,Consolas,monospace;fill:#9fcfd2}
.d{font:13px ui-monospace,Menlo,Consolas,monospace;fill:#dfe7e8}.dl{font:600 12px ${FONT};fill:#6cc3c9;letter-spacing:.08em}.f{font:12px ${FONT};fill:#7d969a}
</style>
<rect class="bg" width="${DW}" height="${DH}" rx="14"/>
<text class="h" x="40" y="46">Country Data Pack · ten tables, one id</text>
<text class="s" x="40" y="72">Every table is CSV and Parquet. Tables join observations on the key shown on each line.</text>
${lines}
${boxes.map(box).join('\n')}
<text class="dl" x="40" y="528">DOCS AND CHECKS</text>
${docs.map((d, i) => `<text class="d" x="${40 + i * 155}" y="552">${d}</text>`).join('')}
<text class="f" x="40" y="${DH - 18}">Diplomatica, CC BY 4.0 · row counts from the pack when the site was built · diplomatica.io/bulk-data-license/</text>
</svg>`;
}
