#!/usr/bin/env node
// Refreshes datasets/ember/ from Ember's Yearly Electricity Data (CC BY 4.0):
// each country's electricity generation by source, as shares of the total.
// Written to the Factbook's "Electricity generation sources" field.
//
//   npm run refresh:ember

import { entityByIso3, writeObservations, writeJson, TODAY } from './lib.mjs';
import { parseCsv } from './un-wpp.mjs';

const SOURCE = 'ember';
const KEY = 'energy.electricity_generation_sources';
const YEARS = 3;
const CSV = 'https://storage.googleapis.com/emb-prod-bkt-publicdata/public-downloads/yearly_full_release_long_format.csv';

// Ember fuel -> label, in display order.
export const FUELS = [
  ['Coal', 'coal'], ['Gas', 'natural gas'], ['Other Fossil', 'other fossil fuels'], ['Nuclear', 'nuclear'],
  ['Hydro', 'hydroelectricity'], ['Wind', 'wind'], ['Solar', 'solar'], ['Bioenergy', 'biomass and waste'], ['Other Renewables', 'other renewables'],
];

const col = (row, ...names) => { for (const n of names) if (row[n] != null) return row[n]; return undefined; };

export function rowsFrom(records) {
  const data = new Map(); // entity -> year -> fuel -> share
  for (const r of records) {
    if (col(r, 'Category') !== 'Electricity generation' || col(r, 'Subcategory') !== 'Fuel' || col(r, 'Unit') !== '%') continue;
    const id = entityByIso3.get(col(r, 'ISO 3 code', 'Country code'));
    const v = Number(col(r, 'Value'));
    if (!id || !Number.isFinite(v)) continue;
    const y = String(col(r, 'Year'));
    if (!data.has(id)) data.set(id, new Map());
    if (!data.get(id).has(y)) data.get(id).set(y, new Map());
    data.get(id).get(y).set(col(r, 'Variable'), v);
  }
  const out = new Map();
  for (const [id, years] of data) {
    const rows = [...years.keys()].sort((a, b) => Number(b) - Number(a)).slice(0, YEARS).map((y) => {
      const shares = years.get(y);
      const items = FUELS.filter(([f]) => shares.get(f) > 0).map(([f, label]) => ({ label, text: `${Math.round(shares.get(f) * 10) / 10}% of total generation (${y})` }));
      return {
        entity_id: id, field_key: KEY, value: { items }, value_num: null, unit: 'percent', period: y, as_of: `${y}-12-31`,
        source_id: SOURCE, license_id: 'cc-by-4.0', method: 'reported',
        note: 'Share of electricity generated in the year by each source. Ember compiles national statistics and fills gaps with its own estimates.',
        retrieved_at: TODAY, release: `Ember, Yearly Electricity Data (${TODAY.slice(0, 7)} download)`,
        url: 'https://ember-energy.org/data/yearly-electricity-data/',
      };
    }).filter((r) => r.value.items.length);
    if (rows.length) out.set(id, rows);
  }
  return out;
}

async function main() {
  const res = await fetch(CSV, { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' } });
  if (!res.ok) throw new Error(`Ember: ${res.status} ${res.statusText} for ${CSV}`);
  const text = await res.text();
  const records = parseCsv(text);
  const rows = rowsFrom(records);
  if (rows.size < 150) {
    console.error(`Ember: ${text.length} bytes, ${records.length} records; first 400 chars:\n${text.slice(0, 400)}`);
    const seen = (k) => [...new Set(records.slice(0, 200000).map((r) => r[k]))].slice(0, 25).join(' | ');
    for (const k of ['Category', 'Subcategory', 'Unit', 'Variable', 'Area type']) console.error(`${k}: ${seen(k)}`);
    throw new Error(`Ember: only ${rows.size} places mapped; the file layout may have changed`);
  }
  const r = writeObservations(SOURCE, rows);
  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE,
    publisher: 'Ember',
    dataset: 'Yearly Electricity Data',
    url: 'https://ember-energy.org/data/yearly-electricity-data/',
    license_id: 'cc-by-4.0',
    cadence: 'yearly, with monthly updates for large economies; checked monthly by the Refresh data workflow',
    priority: 50,
    last_checked: TODAY,
    short_name: 'Ember',
    refresh: 'npm run refresh:ember',
  });
  console.log(`ember: ${r.total} rows for ${r.entities} entities, ${r.changed} new or changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
