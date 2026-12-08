#!/usr/bin/env node
// Refreshes datasets/ilo-ilostat/: average monthly earnings, the monthly minimum wage
// and average weekly hours worked, from the ILO's ILOSTAT API (CC BY 4.0 for
// datasets published since 3 May 2023: https://www.ilo.org/rights-and-permissions).
// Keeps the latest year per country (2015 or later) and the two years before it. Values
// under 1 (a zero reported where a country has no single national figure) are skipped.
//
//   npm run refresh:ilo
import { entityByIso3, writeObservations, TODAY } from './lib.mjs';
import { parseCsv } from './un-wpp.mjs';

const API = 'https://rplumber.ilo.org/data/indicator/';
const SERIES = [
  { id: 'EAR_EMTA_SEX_CUR_NB_A', q: '&sex=SEX_T', cur: 'CUR_TYPE_USD', key: 'economy.average_monthly_earnings_usd', unit: 'USD per month', digits: 0,
    note: 'Average monthly earnings of employees, converted to US dollars at the year\'s average exchange rate by the ILO.' },
  { id: 'EAR_EMTA_SEX_CUR_NB_A', q: '&sex=SEX_T', cur: 'CUR_TYPE_PPP', key: 'economy.average_monthly_earnings_ppp', unit: 'international $ (PPP) per month', digits: 0,
    note: 'Average monthly earnings of employees in purchasing power parity dollars, which adjust for price levels, so countries can be compared.' },
  { id: 'EAR_INEE_CUR_NB_A', q: '', cur: 'CUR_TYPE_USD', key: 'economy.minimum_wage_monthly_usd', unit: 'USD per month', digits: 0,
    note: 'Statutory monthly minimum wage, converted to US dollars by the ILO. Some countries set several minimum wages by sector or region; the ILO reports the main one.' },
  { id: 'HOW_TEMP_SEX_NB_A', q: '&sex=SEX_T', cur: null, key: 'people.average_weekly_hours', unit: 'hours per week', digits: 1,
    note: 'Average weekly hours actually worked per employed person (all jobs).' },
];
const FIRST_YEAR = 2015;

const rows = new Map();
const push = (id, r) => { if (!rows.has(id)) rows.set(id, []); rows.get(id).push(r); };
for (const s of SERIES) {
  const url = `${API}?id=${s.id}&format=.csv${s.q}&timefrom=${FIRST_YEAR}`;
  let text;
  for (let i = 0; i < 4 && !text; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); text = await r.text(); } catch (e) { if (i === 3) throw new Error(`${s.id}: ${e.message}`); await new Promise((r) => setTimeout(r, 3000 * 2 ** i)); }
  }
  const data = parseCsv(text).filter((r) => (!s.cur || r.classif1 === s.cur) && r.obs_value !== '' && +r.obs_value >= 1 && +r.time >= FIRST_YEAR);
  // One value per country and year: the first source listed (ILOSTAT lists its preferred source first).
  const by = new Map();
  for (const r of data) {
    const id = entityByIso3.get(r.ref_area);
    if (!id) continue;
    const k = `${id}|${r.time}`;
    if (!by.has(k)) by.set(k, r);
  }
  const years = new Map();
  for (const k of by.keys()) { const [id, y] = k.split('|'); if (!years.has(id)) years.set(id, []); years.get(id).push(y); }
  let n = 0;
  for (const [id, ys] of years) {
    for (const y of ys.sort().reverse().slice(0, 3)) {
      const r = by.get(`${id}|${y}`);
      const v = Math.round(+r.obs_value * 10 ** s.digits) / 10 ** s.digits;
      push(id, { entity_id: id, field_key: s.key, value: v, value_num: v, unit: s.unit, period: String(y), as_of: TODAY, source_id: 'ilo-ilostat', license_id: 'cc-by-4.0',
        method: 'reported', note: s.note, retrieved_at: TODAY, release: `ILOSTAT, indicator ${s.id}`, url: `https://rshiny.ilo.org/dataexplorer/?lang=en&id=${s.id}` });
      n++;
    }
  }
  console.log(`${s.key}: ${years.size} places, ${n} rows`);
}
const r = writeObservations('ilo-ilostat', rows);
console.log(`ilo-ilostat: ${r.entities} places, ${r.total} rows, ${r.changed} changed`);
