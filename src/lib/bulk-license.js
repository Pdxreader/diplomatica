// The planned bulk data license (/bulk-data-license/): which facts could be sold as
// files, worked out from the same license gate as scripts/export-bulk.mjs (only rows whose
// license says commercial "yes" in data/licenses.json), plus the picture on the page.
// Prices on the page are placeholders: nothing is for sale until the company, written
// license terms and billing exist (see docs/bulk-data-license.md).
import fs from 'node:fs';
import path from 'node:path';
import { getLicenses, getSources, getEntities } from './data.js';
import { exportable } from '../../scripts/lib/export.mjs';

export const BULK_PATH = '/bulk-data-license/';
export const BULK_SAMPLE_PATH = '/bulk-data-license-sample.csv';
export const BULK_IMAGE_PATH = '/media/data/resale-safe-country-data-by-source.svg';
export const BULK_CARD = 'bulk-data-license';
export const BULK_MODIFIED = '2026-12-20';
// Countries in the free sample file: four continents, all with a full set of fields.
export const SAMPLE_IDS = ['japan', 'germany', 'brazil', 'kenya'];

// Placeholder price ranges in US dollars a year (estimates to test demand, not quotes).
export const PLANS = [
  { id: 'team', from: 500, to: 2000 },
  { id: 'company', from: 5000, to: 25000 },
  { id: 'custom', from: null, to: null },
];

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
export function bulkSampleCsv() {
  const ids = new Set(SAMPLE_IDS);
  const licenses = getLicenses();
  const cols = ['entity_id', 'field_key', 'value_num', 'value_text', 'unit', 'period', 'as_of', 'source_id', 'license_id', 'license_name', 'method', 'url'];
  const esc = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const text = (r) => r.value_num != null ? null : r.value_text ?? (r.value != null && typeof r.value !== 'object' ? r.value : r.value_num == null && r.value != null ? JSON.stringify(r.value) : null);
  const rows = bulkPack().kept.filter((r) => ids.has(r.entity_id))
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.field_key.localeCompare(b.field_key) || String(a.period).localeCompare(String(b.period)));
  const line = (r) => cols.map((c) => esc(c === 'value_text' ? text(r) : c === 'license_name' ? licenses.get(r.license_id)?.name : r[c])).join(',');
  return [cols.join(','), ...rows.map(line)].join('\n') + '\n';
}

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
