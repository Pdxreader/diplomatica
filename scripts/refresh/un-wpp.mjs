#!/usr/bin/env node
// Refreshes datasets/un-wpp/ from the UN World Population Prospects (UN DESA
// Population Division), the source behind most countries' population figures.
// License: CC BY 3.0 IGO. Covers places the World Bank doesn't (Taiwan, Anguilla,
// the Falklands, Cook Islands, Holy See, Western Sahara ...) and adds median age.
//
// WPP publishes estimates up to the year before each revision and projections
// after it. We keep years up to last year only, so a far projection never shows,
// and label each row with what it is.
//
//   npm run refresh:wpp

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { entityByIso3, writeObservations, writeJson, TODAY, ROOT, flagDisagreements, writeReview } from './lib.mjs';

const SOURCE = 'un-wpp';
const LAST_YEAR = new Date().getUTCFullYear() - 1;
const YEARS = 3;
// Newest revision first; the script uses the first one that downloads.
const REVISIONS = [2026, 2024];
const url = (rev) => `https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP${rev}_Demographic_Indicators_Medium.csv.gz`;

// column -> field. scale converts thousands to people. Only median age (which the
// World Bank doesn't publish) is written for every place; the rest fills in places
// the World Bank skips, so a UN projection never displaces a national figure.
export const COLUMNS = [
  { col: 'TPopulation1July', key: 'people.population', unit: 'people', scale: 1000, digits: 0 },
  { col: 'PopGrowthRate', key: 'people.population_growth', unit: 'percent', digits: 2 },
  { col: 'MedianAgePop', key: 'people.median_age', unit: 'years', digits: 1, everywhere: true },
  { col: 'LEx', key: 'people.life_expectancy', unit: 'years', digits: 1 },
  { col: 'CBR', key: 'people.birth_rate', unit: 'births per 1,000 people', digits: 1 },
  { col: 'CDR', key: 'people.death_rate', unit: 'deaths per 1,000 people', digits: 1 },
  { col: 'TFR', key: 'people.fertility_rate', unit: 'children per woman', digits: 2 },
  { col: 'IMR', key: 'people.infant_mortality', unit: 'deaths per 1,000 live births', digits: 1 },
];

// Minimal CSV parser (quoted fields may hold commas, e.g. "China, Taiwan Province of China").
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') q = false;
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

export function rowsFor(records, rev, { skip = new Set() } = {}) {
  const estimatesTo = rev - 1; // WPP 2024: estimates to 2023, projections from 2024
  const byEntity = new Map();
  for (const r of records) {
    if (r.Variant && r.Variant !== 'Medium') continue;
    const entityId = entityByIso3.get(r.ISO3_code);
    const year = Number(r.Time);
    if (!entityId || !(year <= LAST_YEAR)) continue;
    if (!byEntity.has(entityId)) byEntity.set(entityId, []);
    byEntity.get(entityId).push(r);
  }
  const out = new Map();
  for (const [entityId, recs] of byEntity) {
    recs.sort((a, b) => Number(b.Time) - Number(a.Time));
    const rows = [];
    for (const c of COLUMNS) {
      if (!c.everywhere && skip.has(entityId)) continue;
      for (const r of recs.filter((x) => x[c.col] !== '' && x[c.col] != null).slice(0, YEARS)) {
        const year = Number(r.Time);
        const v = round(Number(r[c.col]) * (c.scale ?? 1), c.digits);
        if (!Number.isFinite(v)) continue;
        const projected = year > estimatesTo;
        rows.push({
          entity_id: entityId,
          field_key: c.key,
          value: v,
          value_num: v,
          unit: c.unit,
          period: String(year),
          as_of: `${rev}-07-11`,
          source_id: SOURCE,
          license_id: 'cc-by-3.0-igo',
          method: 'estimate',
          note: projected
            ? `UN World Population Prospects ${rev}, medium-variant figure for ${year} (the revision's estimates run to ${estimatesTo}; later years are projected from them).`
            : `UN World Population Prospects ${rev} estimate.`,
          retrieved_at: TODAY,
          release: `World Population Prospects ${rev}, released 11 July ${rev}`,
          url: 'https://population.un.org/wpp/downloads',
        });
      }
    }
    out.set(entityId, rows);
  }
  return out;
}

async function download() {
  for (const rev of REVISIONS) {
    const res = await fetch(url(rev), { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' } });
    if (!res.ok) { console.log(`WPP${rev}: ${res.status}`); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    return { rev, text: zlib.gunzipSync(buf).toString('utf8') };
  }
  throw new Error('No WPP revision could be downloaded');
}

async function main() {
  const { rev, text } = await download();
  const records = parseCsv(text);
  // Places with World Bank rows get median age only.
  const wbDir = path.join(ROOT, 'datasets/wb-wdi/observations');
  const skip = new Set(fs.existsSync(wbDir) ? fs.readdirSync(wbDir).map((f) => f.replace(/\.json$/, '')) : []);
  const rows = rowsFor(records, rev, { skip });
  writeReview(SOURCE, flagDisagreements(rows));
  const res = writeObservations(SOURCE, rows);
  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE,
    publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
    dataset: `World Population Prospects ${rev}`,
    url: 'https://population.un.org/wpp/',
    license_id: 'cc-by-3.0-igo',
    cadence: 'every two years; checked monthly by the Refresh data workflow',
    // Below the World Bank (50), which republishes WPP figures with national updates.
    priority: 45,
    last_checked: TODAY,
    short_name: 'UN Population Division',
    refresh: 'npm run refresh:wpp',
  });
  console.log(`un-wpp ${rev}: ${res.total} rows for ${res.entities} entities, ${res.changed} new or changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
