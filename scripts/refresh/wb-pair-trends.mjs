// World Bank series (WDI, 1990 on) behind the "since 1990" section on the country comparison
// pages that have no hand-written analysis (src/lib/pair-trends.js). Same shape as
// long-run.json; kept apart so the hand-written texts and their checks do not move with it.
//
//   node scripts/refresh/wb-pair-trends.mjs     (then npm test)
import fs from 'node:fs';
import { getPairs } from '../../src/lib/versus.js';
import { hasPairAnalysis } from '../../src/lib/analysis.js';

const OUT = 'datasets/wb-wdi/pair-trends.json';
// name -> [WDI code, decimals kept]
const SERIES = { g: ['NY.GDP.PCAP.PP.KD', 0], p: ['SP.POP.TOTL', 0], l: ['SP.DYN.LE00.IN', 2], f: ['SP.DYN.TFRT.IN', 3], c: ['EN.GHG.CO2.PC.CE.AR5', 3] };
const known = JSON.parse(fs.readFileSync('datasets/wb-wdi/long-run.json', 'utf8')).series;
const iso = [...new Set(getPairs().filter((p) => !hasPairAnalysis(p.slug)).flatMap((p) => [p.a.iso3, p.b.iso3]))].sort();
const out = { about: 'Long-run WDI series for the "since 1990" section on country comparison pages. Written by scripts/refresh/wb-pair-trends.mjs.', source_id: 'wb-wdi', retrieved_at: new Date().toISOString().slice(0, 10), series: {} };
const get = async (url) => {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return await r.json(); } catch (e) { if (i === 3) throw e; await new Promise((f) => setTimeout(f, 3000)); }
  }
};
await Promise.all(Object.entries(SERIES).map(async ([key, [code, digits]]) => {
  // Taiwan is not in World Bank data, so its pairs have no section.
  const [meta, rows] = await get(`https://api.worldbank.org/v2/country/${iso.filter((c) => c !== 'TWN').join(';')}/indicator/${code}?format=json&per_page=20000&date=1990:2100`);
  if (meta.pages !== 1) throw new Error(`${code}: more than one page`);
  const values = {};
  for (const r of [...rows].reverse()) if (r.value != null) (values[r.countryiso3code] ??= {})[r.date] = Number(r.value.toFixed(digits));
  out.series[key] = { code, name: rows[0].indicator.value, updated: meta.lastupdated, license_id: known[key].license_id, values };
}));
out.series = Object.fromEntries(Object.keys(SERIES).map((k) => [k, out.series[k]]));
fs.writeFileSync(OUT, `${JSON.stringify(out).replace(/("(?:[a-z])":\{"code")/g, '\n$1')}\n`);
for (const [k, s] of Object.entries(out.series)) console.log(k, s.code, s.license_id, s.updated, Object.keys(s.values).length);
