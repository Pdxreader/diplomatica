#!/usr/bin/env node
// Refreshes datasets/nbp-rates/: average exchange rates from Narodowy Bank Polski
// (the central bank of Poland). Table A: about 33 major currencies, every working day.
// Table B: about 115 other currencies, once a week (Wednesdays). Rates are zloty (PLN)
// per one unit of the currency. Together they cover most of the world's currencies,
// which the ECB's list does not.
// Reuse: NBP's terms for re-use of public sector information allow reuse free of
// charge with the source named ("nbp.pl"), the date of the data, and a note that it
// was processed. https://static.nbp.pl/dokumenty/regulaminy/regulamin_nbppl_en.pdf
// NBP's name and logo may not be used to suggest endorsement.
//
//   npm run refresh:nbp
import { getText, mergeHistory, latestOf, readJsonIf, writeAssets, writeHistory, writeJson, TODAY } from './lib.mjs';

export const SOURCE = 'nbp-rates';
export const FIRST = '2021-01-01';
const API = 'https://api.nbp.pl/api/exchangerates/tables';

// NBP API tables -> { CODE: { date: PLN per unit } }
export function parseNbp(tables) {
  const out = {};
  for (const t of tables ?? []) for (const r of t.rates ?? []) {
    if (!r.code || !(r.mid > 0)) continue;
    (out[r.code.toUpperCase()] ??= {})[t.effectiveDate] = r.mid;
  }
  return out;
}

// NBP allows at most 93 days per query.
export function ranges(start, end, days = 90) {
  const out = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += (days + 1) * 864e5) {
    const to = Math.min(t + days * 864e5, Date.parse(end));
    out.push([new Date(t).toISOString().slice(0, 10), new Date(to).toISOString().slice(0, 10)]);
  }
  return out;
}

export function assetRows(hist, table, today = TODAY, names = {}) {
  const newest = hist.dates.at(-1);
  const stale = table === 'A' ? 14 : 28;
  return Object.entries(latestOf(hist))
    .filter(([, l]) => (Date.parse(newest) - Date.parse(l.date)) / 864e5 <= stale)
    .map(([code, l]) => ({
      asset_id: `currency:${code.toLowerCase()}`, field_key: 'finance.rate_in_pln', value: l.value, value_num: l.value,
      unit: `PLN per ${code}`, period: l.date, as_of: l.date, source_id: SOURCE, license_id: 'nbp-reuse', method: 'reported',
      retrieved_at: today, release: `NBP table ${table} of average exchange rates, ${l.date}`, url: `https://nbp.pl/en/statistic-and-financial-reporting/rates/table-${table.toLowerCase()}/`,
      ...(names[code] ? { note: `NBP name: ${names[code]}` } : {}),
    }));
}

async function main() {
  const rows = [];
  const summary = [];
  for (const table of ['A', 'B']) {
    const file = `history-${table.toLowerCase()}.json`;
    const old = readJsonIf(`datasets/${SOURCE}/${file}`, null);
    const start = old?.dates?.length ? new Date(Date.parse(old.dates.at(-1)) - 21 * 864e5).toISOString().slice(0, 10) : FIRST;
    const fresh = {};
    const names = {};
    for (const [a, b] of ranges(start, TODAY)) {
      const text = await getText(`${API}/${table}/${a}/${b}/?format=json`, { headers: { accept: 'application/json' } });
      if (!text) continue; // 404: no table in that range
      const tables = JSON.parse(text);
      for (const t of tables) for (const r of t.rates) names[r.code] = r.currency;
      for (const [c, vals] of Object.entries(parseNbp(tables))) Object.assign((fresh[c] ??= {}), vals);
      await new Promise((r) => setTimeout(r, 400));
    }
    const hist = mergeHistory(old, fresh, { from: FIRST });
    const n = Object.keys(latestOf(hist)).length;
    if (n < (table === 'A' ? 25 : 80)) throw new Error(`NBP table ${table}: only ${n} currencies; refusing to write`);
    writeHistory(SOURCE, hist, { base: 'PLN', table, unit: 'zloty (PLN) per 1 unit of currency', source_id: SOURCE, license_id: 'nbp-reuse' }, file);
    rows.push(...assetRows(hist, table, TODAY, names));
    summary.push(`table ${table}: ${n} currencies, ${hist.dates.length} dates, latest ${hist.dates.at(-1)}`);
  }
  // A currency in both tables (rare, when NBP moves one) keeps the daily table A row.
  const seen = new Set();
  const unique = rows.filter((r) => (seen.has(r.asset_id) ? false : seen.add(r.asset_id)));
  writeAssets(SOURCE, unique);
  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE, publisher: 'Narodowy Bank Polski (National Bank of Poland)', dataset: 'Average exchange rates of foreign currencies (tables A and B)',
    url: 'https://nbp.pl/en/statistic-and-financial-reporting/rates/', license_id: 'nbp-reuse',
    cadence: 'table A every working day, table B every Wednesday; checked four times a day by the Finance rates workflow',
    priority: 55, last_checked: TODAY, short_name: 'nbp.pl', refresh: 'npm run refresh:nbp', scope: 'finance',
    note: 'Average exchange rates for about 150 currencies against the Polish zloty (table A daily, table B weekly). Used on the /currencies/ pages for currencies the ECB does not quote; rates against the US dollar are calculated from them. Source: nbp.pl.',
  });
  console.log(`nbp-rates: ${summary.join('; ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
