#!/usr/bin/env node
// Refreshes datasets/coingecko/: market data for the coins listed in data/coins.json
// (price, market cap, 24-hour volume, supply, all-time high), from the CoinGecko API.
//
// Terms (https://www.coingecko.com/en/api_terms): pages showing this data must say
// "Powered by CoinGecko" with a link; the data may not be redistributed or syndicated;
// a stored copy must be refreshed at least every 24 hours. So these rows carry the
// `coingecko-api` license: shown on web pages only, never in the /v1 JSON API, the
// MCP server or bulk files. The Finance rates workflow runs this four times a day.
//
// Key: COINGECKO_API_KEY (a GitHub Actions secret). COINGECKO_PLAN=pro switches to the
// paid API host. Without a key it uses the keyless public API, which is slow and meant
// for testing.
//
//   npm run refresh:crypto
import { getJson, mergeHistory, readJsonIf, writeAssets, writeHistory, writeJson, sig, TODAY, NOW } from './lib.mjs';

export const SOURCE = 'coingecko';
const KEY = process.env.COINGECKO_API_KEY || '';
const PRO = process.env.COINGECKO_PLAN === 'pro';
const HOST = PRO ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';
const HEADERS = KEY ? { [PRO ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: KEY } : {};
const PAUSE = KEY ? 2500 : 15000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cg = (p) => getJson(`${HOST}${p}`, { headers: HEADERS, tries: 5 });

// Fields kept from /coins/markets, with their units.
export const MARKET_FIELDS = [
  ['finance.price_usd', 'current_price', 'USD'],
  ['finance.market_cap_usd', 'market_cap', 'USD'],
  ['finance.fully_diluted_value_usd', 'fully_diluted_valuation', 'USD'],
  ['finance.volume_24h_usd', 'total_volume', 'USD'],
  ['finance.change_24h_pct', 'price_change_percentage_24h_in_currency', 'percent'],
  ['finance.change_7d_pct', 'price_change_percentage_7d_in_currency', 'percent'],
  ['finance.change_30d_pct', 'price_change_percentage_30d_in_currency', 'percent'],
  ['finance.change_1y_pct', 'price_change_percentage_1y_in_currency', 'percent'],
  ['finance.circulating_supply', 'circulating_supply', 'coins'],
  ['finance.total_supply', 'total_supply', 'coins'],
  ['finance.max_supply', 'max_supply', 'coins'],
  ['finance.all_time_high_usd', 'ath', 'USD'],
  ['finance.all_time_low_usd', 'atl', 'USD'],
];

export function marketRows(markets, now = NOW) {
  const rows = [];
  for (const m of markets) {
    const asOf = (m.last_updated || now).slice(0, 16) + 'Z';
    const base = { asset_id: `crypto:${m.id}`, period: asOf.slice(0, 10), as_of: asOf, source_id: SOURCE, license_id: 'coingecko-api', method: 'reported', retrieved_at: now, url: `https://www.coingecko.com/en/coins/${m.id}` };
    for (const [key, col, unit] of MARKET_FIELDS) {
      const v = m[col];
      if (v == null || !Number.isFinite(v)) continue;
      const value = unit === 'percent' ? Math.round(v * 100) / 100 : sig(v, 8);
      const extra = key === 'finance.all_time_high_usd' && m.ath_date ? { note: `Reached ${m.ath_date.slice(0, 10)}` }
        : key === 'finance.all_time_low_usd' && m.atl_date ? { note: `Reached ${m.atl_date.slice(0, 10)}` } : {};
      rows.push({ ...base, field_key: key, value, value_num: value, unit, ...extra });
    }
  }
  return rows;
}

// Coins in CoinGecko's top 100 that we neither list nor exclude: listed in review.json
// so someone can decide whether they belong (and write their explainer).
export function newcomers(top, coins) {
  const known = new Set([...coins.coins.map((c) => c.id), ...coins.excluded.map((c) => c.id)]);
  return top.filter((m) => !known.has(m.id)).map((m) => ({ id: m.id, symbol: m.symbol?.toUpperCase(), name: m.name, market_cap_rank: m.market_cap_rank }));
}

async function main() {
  const coins = readJsonIf('data/coins.json', null);
  if (!coins) throw new Error('data/coins.json is missing');
  const ids = coins.coins.map((c) => c.id);
  const markets = [];
  for (let i = 0; i < ids.length; i += 100) {
    markets.push(...await cg(`/coins/markets?vs_currency=usd&ids=${ids.slice(i, i + 100).join(',')}&per_page=250&price_change_percentage=24h,7d,30d,1y`));
    await sleep(PAUSE);
  }
  const missing = ids.filter((id) => !markets.some((m) => m.id === id));
  if (markets.length < ids.length * 0.8) throw new Error(`CoinGecko returned ${markets.length} of ${ids.length} coins; refusing to write`);
  if (missing.length) console.warn(`Not returned by CoinGecko (check the id in data/coins.json): ${missing.join(', ')}`);

  const rows = marketRows(markets);
  writeAssets(SOURCE, rows);

  // Daily closing price history (the last price we saw each UTC day).
  const old = readJsonIf(`datasets/${SOURCE}/history.json`, null);
  const fresh = {};
  for (const m of markets) if (m.current_price != null) fresh[m.id] = { [(m.last_updated || NOW).slice(0, 10)]: sig(m.current_price, 8) };
  // Backfill a year for coins with no history yet (one call each).
  const have = new Set(Object.keys(old?.rates ?? {}));
  let backfilled = 0;
  for (const id of ids.filter((x) => !have.has(x) && markets.some((m) => m.id === x))) {
    try {
      const chart = await cg(`/coins/${id}/market_chart?vs_currency=usd&days=365&interval=daily`);
      const series = {};
      for (const [t, p] of chart.prices ?? []) series[new Date(t).toISOString().slice(0, 10)] = sig(p, 8);
      fresh[id] = { ...series, ...fresh[id] };
      backfilled++;
    } catch (e) { console.warn(`history for ${id}: ${e.message}`); }
    await sleep(PAUSE);
  }
  const from = new Date(Date.now() - 3 * 366 * 864e5).toISOString().slice(0, 10);
  const hist = mergeHistory(old, fresh, { from });
  writeHistory(SOURCE, hist, { base: 'USD', unit: 'US dollars per coin, last price of each UTC day', source_id: SOURCE, license_id: 'coingecko-api' });

  // Slow-changing coin details (launch date, hashing algorithm, links): refreshed
  // when missing or older than 30 days, a few per run.
  const meta = readJsonIf(`datasets/${SOURCE}/details.json`, {});
  const due = ids.filter((id) => !meta[id] || (Date.parse(TODAY) - Date.parse(meta[id].retrieved_at)) / 864e5 > 30).slice(0, KEY ? 15 : 4);
  for (const id of due) {
    try {
      const d = await cg(`/coins/${id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`);
      meta[id] = {
        genesis_date: d.genesis_date || null, hashing_algorithm: d.hashing_algorithm || null,
        homepage: d.links?.homepage?.find(Boolean) || null, whitepaper: d.links?.whitepaper || null,
        github: d.links?.repos_url?.github?.find(Boolean) || null, explorer: d.links?.blockchain_site?.find(Boolean) || null,
        categories: (d.categories ?? []).filter(Boolean).slice(0, 8), platforms: Object.keys(d.platforms ?? {}).filter(Boolean),
        retrieved_at: TODAY,
      };
    } catch (e) { console.warn(`details for ${id}: ${e.message}`); }
    await sleep(PAUSE);
  }
  writeJson(`datasets/${SOURCE}/details.json`, Object.fromEntries(Object.entries(meta).sort()));

  try {
    const top = await cg('/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1');
    writeJson(`datasets/${SOURCE}/review.json`, { checked: TODAY, note: 'Top-100 coins not in data/coins.json and not excluded there.', coins: newcomers(top, coins) });
  } catch (e) { console.warn(`top 100: ${e.message}`); }

  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE, publisher: 'CoinGecko', dataset: 'CoinGecko API: coin market data', url: 'https://www.coingecko.com/en/api',
    license_id: 'coingecko-api', cadence: 'every six hours by the Finance rates workflow', priority: 50, last_checked: TODAY,
    short_name: 'CoinGecko', refresh: 'npm run refresh:crypto', scope: 'finance',
    note: 'Prices, market caps, volume and supply for the coins on the /crypto/ pages. Shown on those pages only, with the credit "Powered by CoinGecko" its API terms require; not included in our API, MCP server or data files.', as_of: NOW,
  });
  console.log(`coingecko: ${markets.length} coins, ${rows.length} rows, ${backfilled} histories backfilled, ${due.length} details refreshed, ${hist.dates.length} days of history`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
