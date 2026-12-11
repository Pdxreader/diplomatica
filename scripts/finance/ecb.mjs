#!/usr/bin/env node
// Refreshes datasets/ecb-eurofxref/: the ECB's euro foreign exchange reference rates
// (about 30 currencies, set around 16:00 CET on TARGET working days).
// Reuse: free, including commercial use, if the source is cited ("Source: ECB
// statistics") and the figures are not changed. https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html
// We store the rates exactly as published (units of currency per 1 euro). Rates
// against the US dollar are worked out on the page and labelled as derived.
//
//   npm run refresh:ecb
import { parseCsv } from '../refresh/un-wpp.mjs';
import { getText, mergeHistory, latestOf, readJsonIf, writeAssets, writeHistory, writeJson, TODAY } from './lib.mjs';

export const SOURCE = 'ecb-eurofxref';
export const FIRST = '2021-01-01';
const API = 'https://data-api.ecb.europa.eu/service/data/EXR/D..EUR.SP00.A';

// SDMX CSV rows -> { CODE: { date: value } }
export function parseEcb(rows) {
  const out = {};
  for (const r of rows) {
    if (r.FREQ !== 'D' || r.CURRENCY_DENOM !== 'EUR' || r.EXR_TYPE !== 'SP00' || r.OBS_VALUE === '' || r.OBS_VALUE == null) continue;
    const v = Number(r.OBS_VALUE);
    if (!Number.isFinite(v) || v <= 0) continue;
    (out[r.CURRENCY] ??= {})[r.TIME_PERIOD] = v;
  }
  return out;
}

export function assetRows(hist, today = TODAY) {
  const latest = latestOf(hist);
  const newest = hist.dates.at(-1);
  return Object.entries(latest)
    // A currency the ECB stopped quoting (the Russian rouble in 2022, the Bulgarian lev
    // when Bulgaria joined the euro) keeps its history but gets no current rate.
    .filter(([, l]) => (Date.parse(newest) - Date.parse(l.date)) / 864e5 <= 14)
    .map(([code, l]) => ({
      asset_id: `currency:${code.toLowerCase()}`, field_key: 'finance.rate_per_eur', value: l.value, value_num: l.value,
      unit: `${code} per EUR`, period: l.date, as_of: l.date, source_id: SOURCE, license_id: 'ecb-reuse', method: 'reported',
      retrieved_at: today, release: `Euro foreign exchange reference rates, ${l.date}`,
      url: `https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-${code.toLowerCase()}.en.html`,
    }));
}

async function main() {
  const old = readJsonIf(`datasets/${SOURCE}/history.json`, null);
  // Re-read the last month so revisions (rare) are picked up; first run backfills from FIRST.
  const start = old?.dates?.length ? new Date(Date.parse(old.dates.at(-1)) - 31 * 864e5).toISOString().slice(0, 10) : FIRST;
  const csv = await getText(`${API}?startPeriod=${start}&format=csvdata`, { headers: { accept: 'text/csv' } });
  if (!csv) throw new Error('ECB returned no data');
  const fresh = parseEcb(parseCsv(csv));
  const n = Object.keys(fresh).length;
  if (n < 20) throw new Error(`ECB returned only ${n} currencies; refusing to write`);
  const hist = mergeHistory(old, fresh, { from: FIRST });
  writeHistory(SOURCE, hist, { base: 'EUR', unit: 'units of currency per 1 euro', source_id: SOURCE, license_id: 'ecb-reuse' });
  const rows = assetRows(hist);
  writeAssets(SOURCE, rows);
  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE, publisher: 'European Central Bank', dataset: 'Euro foreign exchange reference rates',
    url: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
    license_id: 'ecb-reuse', cadence: 'daily on TARGET working days around 16:00 CET; checked four times a day by the Finance rates workflow',
    priority: 60, last_checked: TODAY, short_name: 'ECB', refresh: 'npm run refresh:ecb', scope: 'finance',
    note: 'Exchange rates for about 30 currencies, stored exactly as published (per euro). Used on the /currencies/ pages, where rates against the US dollar are calculated from them. Source: ECB statistics.',
  });
  console.log(`ecb-eurofxref: ${rows.length} current rates, ${hist.dates.length} days of history, latest ${hist.dates.at(-1)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
