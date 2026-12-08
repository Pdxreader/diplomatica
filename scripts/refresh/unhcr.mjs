#!/usr/bin/env node
// Refreshes datasets/unhcr/ from UNHCR's Refugee Data Finder population API
// (https://api.unhcr.org/population/v1/, no key needed). License: CC BY 4.0.
//
// One row per place for the latest year with full data, in the Factbook's shape
// for "Refugees and internally displaced persons": refugees and asylum-seekers
// hosted, IDPs and stateless people counted there, and refugees who fled from it.
//
//   npm run refresh:unhcr

import { getJson, entityByIso3, writeObservations, writeJson, TODAY } from './lib.mjs';

const SOURCE = 'unhcr';
const KEY = 'transnational.refugees_and_idps';
const API = 'https://api.unhcr.org/population/v1/population/';

const n = (x) => { const v = Number(String(x ?? '').replace(/,/g, '')); return Number.isFinite(v) ? v : 0; };
const fmt = (v) => v.toLocaleString('en-US');

async function allPages(params) {
  const items = [];
  for (let page = 1; page < 50; page++) {
    const body = await getJson(`${API}?${new URLSearchParams({ ...params, limit: '1000', page: String(page) })}`);
    items.push(...(body.items ?? []));
    if (!body.maxPages || page >= body.maxPages) break;
  }
  return items;
}

// coa = country of asylum (where people are now), coo = country of origin.
export function rowsFrom(year, byAsylum, byOrigin) {
  const per = new Map();
  const get = (id) => { if (!per.has(id)) per.set(id, { refugees: 0, asylum_seekers: 0, idps: 0, stateless: 0, from: 0 }); return per.get(id); };
  for (const r of byAsylum) {
    const id = entityByIso3.get(r.coa_iso);
    if (!id) continue;
    const p = get(id);
    p.refugees += n(r.refugees); p.asylum_seekers += n(r.asylum_seekers); p.idps += n(r.idps); p.stateless += n(r.stateless);
  }
  for (const r of byOrigin) {
    const id = entityByIso3.get(r.coo_iso);
    if (id) get(id).from += n(r.refugees);
  }
  const rows = new Map();
  for (const [id, p] of per) {
    const items = [
      ['refugees', p.refugees], ['asylum-seekers', p.asylum_seekers], ['IDPs', p.idps], ['stateless persons', p.stateless], ['refugees from this country, living abroad', p.from],
    ].filter(([, v]) => v > 0).map(([label, v]) => ({ label, text: `${fmt(v)} (${year})` }));
    if (!items.length) continue;
    rows.set(id, [{
      entity_id: id, field_key: KEY, value: { items }, value_num: null, unit: 'people', period: String(year), as_of: `${year}-12-31`,
      source_id: SOURCE, license_id: 'cc-by-4.0', method: 'reported',
      note: 'End-of-year figures. Refugees and asylum-seekers are counted in the country hosting them; IDPs are displaced inside their own country. Palestine refugees under UNRWA are not included.',
      retrieved_at: TODAY, release: `UNHCR Refugee Data Finder, ${year} end-year population statistics`,
      url: 'https://www.unhcr.org/refugee-statistics/download/',
    }]);
  }
  return rows;
}

async function main() {
  const thisYear = new Date().getUTCFullYear();
  for (const year of [thisYear - 1, thisYear - 2]) {
    const byAsylum = await allPages({ year: String(year), coa_all: 'true' });
    if (byAsylum.length < 150) { console.log(`UNHCR ${year}: only ${byAsylum.length} places, trying the year before`); continue; }
    const byOrigin = await allPages({ year: String(year), coo_all: 'true' });
    const rows = rowsFrom(year, byAsylum, byOrigin);
    const res = writeObservations(SOURCE, rows);
    writeJson(`datasets/${SOURCE}/source.json`, {
      id: SOURCE,
      publisher: 'UNHCR, the UN Refugee Agency',
      dataset: 'Refugee Data Finder: population statistics',
      url: 'https://www.unhcr.org/refugee-statistics/',
      license_id: 'cc-by-4.0',
      cadence: 'yearly (end-year figures each June); checked monthly by the Refresh data workflow',
      priority: 50,
      last_checked: TODAY,
      short_name: 'UNHCR',
      refresh: 'npm run refresh:unhcr',
    });
    console.log(`unhcr ${year}: ${res.total} rows for ${res.entities} entities, ${res.changed} new or changed`);
    return;
  }
  throw new Error('UNHCR: no year with full data');
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
