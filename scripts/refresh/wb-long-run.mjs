// Long-run World Bank series (WDI, 1990 on) behind the written analysis on some country
// comparison and group pages (src/lib/analysis.js). Kept in one small file beside the WDI
// dataset, not as observations, so the current_value view and the trend charts do not change.
//
//   node scripts/refresh/wb-long-run.mjs     (then npm test: tests/analysis.test.mjs checks
//   that every sentence that depends on the direction of a figure is still true)
import fs from 'node:fs';

const OUT = 'datasets/wb-wdi/long-run.json';
// name -> [WDI code, decimals kept, first year]
const SERIES = {
  g: ['NY.GDP.PCAP.PP.KD', 0, 1990], m: ['NY.GDP.MKTP.PP.KD', -6, 1990], n: ['NY.GDP.MKTP.CD', -6, 1990], p: ['SP.POP.TOTL', 0, 1990],
  w: ['SL.GDP.PCAP.EM.KD', 0, 1991], e: ['SL.EMP.TOTL.SP.ZS', 2, 1991], f: ['SP.DYN.TFRT.IN', 3, 1990], o: ['SP.POP.65UP.TO.ZS', 2, 1990],
  x: ['NE.EXP.GNFS.ZS', 2, 1990], k: ['NV.IND.MANF.ZS', 2, 1990], a: ['NV.AGR.TOTL.ZS', 2, 1990], r: ['NY.GDP.TOTL.RT.ZS', 2, 1990],
  c: ['EN.GHG.CO2.PC.CE.AR5', 3, 1990], q: ['SI.POV.GINI', 1, 1990], z: ['EG.ELC.ACCS.ZS', 1, 1990], i: ['SM.POP.NETM', 0, 1990], l: ['SP.DYN.LE00.IN', 2, 1960],
  s: ['BX.TRF.PWKR.DT.GD.ZS', 2, 1990],
  d: ['SI.POV.DDAY', 1, 1981], h: ['NY.GNP.PCAP.PP.KD', 0, 1990], u: ['SP.URB.TOTL.IN.ZS', 2, 1990], j: ['SP.DYN.IMRT.IN', 1, 1990],
};
const PAIRS = ['ESP', 'ITA', 'RUS', 'UKR', 'BRA', 'MEX', 'CHN', 'JPN', 'DEU', 'POL', 'PRK', 'KOR', 'AUT', 'ARG', 'CHL', 'PRT', 'USA'];
// Countries with written analysis on their own page, and the world total they are set against.
const COUNTRIES = ['IND', 'FRA', 'GBR', 'SAU', 'NGA', 'EGY', 'IDN', 'MEX', 'BGD', 'CAN', 'ISL', 'COL', 'PAK', 'WLD'];
// Countries the list guides name, in the series each guide uses.
const GUIDES = { g: 'IRL SGP NOR GUY CHE LUX QAT ARE', h: 'IRL SGP NOR GUY CHE LUX QAT ARE', p: 'PAK NGA BGD ETH COD PHL VNM', l: 'ETH RWA CHE NGA LSO BGD', d: 'BGD ETH VNM COD MDG KEN PAK', n: 'NGA' };
const GROUPS = 'BRN KHM LAO MYS MMR PHL SGP THA TLS VNM AUS CAN FRA IND IDN SAU ZAF TUR GBR EGY ETH IRN ARE ALB BEL BGR HRV CZE DNK EST FIN GRC HUN ISL LVA LTU LUX MNE NLD MKD NOR ROU SVK SVN SWE CYP IRL MLT WLD'.split(' ');
const GROUP_SERIES = new Set(['m', 'n', 'p']);

const licenses = JSON.parse(fs.readFileSync('datasets/wb-wdi/licenses.json', 'utf8')).series;
const get = async (url) => {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return await r.json(); } catch (e) { if (i === 3) throw e; await new Promise((f) => setTimeout(f, 3000)); }
  }
};
const out = { about: 'Long-run WDI series for the written analysis on comparison and group pages. Written by scripts/refresh/wb-long-run.mjs.', source_id: 'wb-wdi', retrieved_at: new Date().toISOString().slice(0, 10), series: {} };
await Promise.all(Object.entries(SERIES).map(async ([key, [code, digits, from]]) => {
  const iso = [...new Set([...PAIRS, ...COUNTRIES, ...(GROUP_SERIES.has(key) ? GROUPS : []), ...(GUIDES[key]?.split(' ') ?? [])])];
  const [meta, rows] = await get(`https://api.worldbank.org/v2/country/${iso.join(';')}/indicator/${code}?format=json&per_page=20000&date=${from}:2100`);
  const known = licenses[code]?.license_id;
  const lic = known ?? await get(`https://api.worldbank.org/v2/sources/2/series/${code}/metadata?format=json`)
    .then((j) => (/CC BY-4\.0/.test(JSON.stringify(j)) ? 'cc-by-4.0' : 'wdi-third-party'));
  const f = 10 ** digits, values = {};
  for (const r of [...rows].reverse()) if (r.value != null) (values[r.countryiso3code] ??= {})[r.date] = Number((Math.round(r.value * f) / f).toFixed(Math.max(0, digits)));
  out.series[key] = { code, name: rows[0].indicator.value, updated: meta.lastupdated, license_id: lic, values };
}));
out.series = Object.fromEntries(Object.keys(SERIES).map((k) => [k, out.series[k]]));
fs.writeFileSync(OUT, `${JSON.stringify(out).replace(/("(?:[a-z])":\{"code")/g, '\n$1')}\n`);
for (const [k, s] of Object.entries(out.series)) console.log(k, s.code, s.license_id, s.updated, Object.keys(s.values).length);
