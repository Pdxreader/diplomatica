#!/usr/bin/env node
// Well-known country scores for the Country Data Pack, one row per place, indicator and year:
//   - UNDP Human Development Index and related indices, HDR 2026 (CC BY 3.0 IGO). UNDP
//     recalculates every year back to 1990 in each report, so the whole series is replaced
//     together and never mixed with another edition. Read from the unmodified UNDP file kept
//     in the DataHub "human-development-index" repository (hdr.undp.org is not reachable from
//     the cloud container), checked against UNDP's file hash recorded there.
//   - World Bank Women, Business and the Law scores (Gender Statistics API, source 14).
//   - Transparency International Corruption Perceptions Index 2025 (CC BY 4.0), scores and
//     TI's ranks since 2012, when its present method began.
// Writes exports/raw/country-scores/scores.json.
//
//   node scripts/pack-extras/country-scores.mjs   (NODE_USE_ENV_PROXY=1 in the cloud container)
import crypto from 'node:crypto';
import { download, writeRaw, entityByIso3 } from './common.mjs';
import { readXlsx } from './xlsx.mjs';
import { parseCsv } from '../refresh/ourairports.mjs';

export const HDR_URL = 'https://raw.githubusercontent.com/datasets/human-development-index/bc84c9434953bdb8f884cd760d00c9074999e05a/archive/HDR26_Composite_indices_complete_time_series.csv';
export const HDR_SHA256 = '87a62b603feb86467f393eacb87dbc3d5049d3ed676dd0786713a0d48c97ff67';
export const CPI_URL = 'https://images.transparencycdn.org/images/CPI2025_Results.xlsx'; // redirects to files.transparencycdn.org
export const HDI = {
  hdi: ['human_development.hdi', 'Human Development Index', '0-1', 'better'],
  le: ['human_development.life_expectancy', 'Life expectancy at birth (HDI input)', 'years', 'better'],
  eys: ['human_development.expected_schooling', 'Expected years of schooling (HDI input)', 'years', 'better'],
  mys: ['human_development.mean_schooling', 'Mean years of schooling (HDI input)', 'years', 'better'],
  gnipc: ['human_development.gni_per_capita', 'Gross national income per person (HDI input)', '2021 PPP dollars', 'better'],
  ihdi: ['human_development.inequality_adjusted_hdi', 'Inequality-adjusted HDI', '0-1', 'better'],
  gdi: ['human_development.gender_development_index', 'Gender Development Index (female HDI / male HDI)', 'ratio', 'neutral'],
  gii: ['human_development.gender_inequality_index', 'Gender Inequality Index', '0-1', 'worse'],
  phdi: ['human_development.planetary_pressures_adjusted_hdi', 'Planetary pressures-adjusted HDI', '0-1', 'better'],
};
const TOPICS = { SAF: 'safety', MOB: 'mobility', WRK: 'work', PAY: 'pay', MAR: 'marriage', PAR: 'parenthood', CHC: 'childcare', ENT: 'entrepreneurship', AST: 'assets', PEN: 'pension' };
const PILLARS = { LAW: ['legal', 'legal framework'], SFR: ['support', 'supportive framework'], ENF: ['enforcement', 'enforcement perceptions'] };
export const WBL = Object.fromEntries(Object.entries(PILLARS).flatMap(([p, [k, name]]) => [
  [`GD_WBL_OVL_${p}`, [`women_business_law.${k}`, `Women, Business and the Law: ${name} score`]],
  ...Object.entries(TOPICS).map(([t, topic]) => [`GD_WBL_${t}_${p}_T`, [`women_business_law.${k}_${topic}`, `Women, Business and the Law: ${name} score, ${topic}`]]),
]));

export function hdiRows(rows, edition) {
  const out = [];
  for (const r of rows) {
    const entity_id = r.iso3 === 'ZZK.WORLD' ? 'world' : entityByIso3.get(r.iso3);
    if (!entity_id) continue;
    for (const [col, v] of Object.entries(r)) {
      const m = col.match(/^([a-z]+)_(\d{4})$/);
      if (!m || !HDI[m[1]] || v === '') continue;
      const [score_key, label, unit, higher_is] = HDI[m[1]];
      out.push({ entity_id, index_name: 'Human Development Index', score_key, label, year: Number(m[2]), value_num: Number(v), unit, higher_is, edition_name: edition, source_id: 'undp-hdr', license_id: 'cc-by-3.0-igo' });
    }
  }
  return out;
}
export function wblRows(code, data) {
  const [score_key, label] = WBL[code];
  return (data ?? []).filter((d) => d.value != null && entityByIso3.has(d.countryiso3code)).map((d) => ({
    entity_id: entityByIso3.get(d.countryiso3code), index_name: 'Women, Business and the Law', score_key, label, year: Number(d.date), value_num: Number(d.value), unit: '0-100', higher_is: 'better', edition_name: 'WBL 2026', source_id: 'wb-wbl', license_id: 'cc-by-3.0-igo',
  }));
}
// The overall score, TI's own rank and number of sources, unchanged. The workbook also holds the
// ratings of the 13 surveys behind the index; those belong to other publishers and are never read.
export function cpiRows(sheet) {
  const h = sheet.findIndex((r) => r[1] === 'ISO3');
  if (h < 0) throw new Error('CPI workbook: header row not found');
  const col = (name, y) => sheet[h].findIndex((c) => new RegExp(`^${name} ${y}$`, 'i').test(c.trim()));
  const years = sheet[h].map((c) => c.match(/^CPI score (\d{4})$/i)?.[1]).filter(Boolean);
  const out = [];
  for (const r of sheet.slice(h + 1)) {
    const entity_id = entityByIso3.get(r[1] === 'KSV' ? 'XKX' : r[1]);
    if (!entity_id) { if (r[1]) console.error(`CPI: no place for ${r[0]} (${r[1]})`); continue; }
    for (const y of years) {
      const v = r[col('CPI score', y)];
      if (!/^\d+(\.\d+)?$/.test(v ?? '')) continue;
      const rank = r[col('Rank', y)];
      out.push({ entity_id, index_name: 'Corruption Perceptions Index', score_key: 'corruption_perceptions.score', label: 'Corruption Perceptions Index score', year: Number(y), value_num: Number(v), unit: '0-100', higher_is: 'better', edition_name: 'CPI 2025', published_rank: /^\d+$/.test(rank ?? '') ? Number(rank) : null, source_id: 'ti-cpi', license_id: 'cc-by-4.0' });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const hdr = await download(HDR_URL);
  const hash = crypto.createHash('sha256').update(hdr).digest('hex');
  if (hash !== HDR_SHA256) throw new Error(`HDR file hash ${hash} does not match UNDP's file`);
  const rows = hdiRows(parseCsv(new TextDecoder('windows-1252').decode(hdr)), 'HDR 2026');
  const codes = Object.keys(WBL);
  for (let i = 0; i < codes.length; i += 6) {
    const got = await Promise.all(codes.slice(i, i + 6).map(async (c) => {
      const [meta, data] = JSON.parse((await download(`https://api.worldbank.org/v2/country/all/indicator/${c}?source=14&format=json&per_page=20000`)).toString('utf8'));
      if (!data || meta.pages > 1) throw new Error(`World Bank ${c}: unexpected answer`);
      return wblRows(c, data);
    }));
    rows.push(...got.flat());
  }
  const wb = readXlsx(await download(CPI_URL));
  const series = Object.keys(wb).find((n) => /timeseries/i.test(n));
  if (!series) throw new Error('CPI workbook: no time series sheet');
  rows.push(...cpiRows(wb[series]));
  writeRaw('country-scores', 'scores.json', { retrieved_at: new Date().toISOString().slice(0, 10), rows });
  const by = {}; for (const r of rows) by[r.index_name] = (by[r.index_name] ?? 0) + 1;
  console.log(`country scores: ${rows.length} rows`, JSON.stringify(by));
}
