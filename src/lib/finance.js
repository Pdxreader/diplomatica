// Build-time data layer for the world finance section (/finance/, /currencies/, /crypto/).
//
// Currencies and coins are assets, not places, so their facts live in
// datasets/<source>/assets.json (asset_id instead of entity_id) with price history in
// history*.json (see scripts/finance/lib.mjs). Rates against the US dollar are worked
// out here from each central bank's published rates and labelled as derived.
//
// All user-facing wording for these pages is in FIN below, so it can move into the
// language files (src/i18n/strings/{lang}.js) when the section is translated.

import fs from 'node:fs';
import path from 'node:path';
import { getEntity, getLicenses, getSources, getMedia, history as obsHistory, SITE } from './data.js';

const ROOT = process.cwd();
const readIf = (p, fallback) => { const f = path.join(ROOT, p); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback; };
const once = (fn) => { let v; let done = false; return () => (done ? v : ((done = true), (v = fn()))); };

export const FIN = {
  hubTitle: 'World Finance: currencies, exchange rates and crypto',
  hubLede: 'Exchange rates for the world’s currencies from central banks, and plain-language guides to the major cryptocurrencies, with every figure cited and dated.',
  currenciesTitle: 'World currencies and exchange rates',
  cryptoTitle: 'Cryptocurrencies: prices and plain-language guides',
  disclaimer: 'For information only. Nothing here is financial or investment advice, or a recommendation to buy, sell or hold any currency or crypto asset. Crypto prices are volatile and can fall to zero. Check figures with a regulated provider before making decisions.',
  kidsNote: 'Crypto pages are written for adults and older students. They are not linked from our classroom lessons.',
  poweredBy: 'Powered by CoinGecko',
  derivedNote: 'Rates against the US dollar and other currencies are calculated by Diplomatica from the central bank’s published rates (cross rates).',
  midNote: 'These are central bank reference (mid-market) rates, not the rate a bank, card or exchange office will give you, which usually includes a margin.',
};

// ---------- formatting ----------
export function fmtRate(n) {
  if (n == null || !Number.isFinite(n)) return '';
  const a = Math.abs(n);
  const d = a >= 1000 ? 2 : a >= 100 ? 3 : a >= 1 ? 4 : a >= 0.01 ? 5 : 8;
  return n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: Math.min(2, d) });
}
export function fmtUsd(n, { compact = false } = {}) {
  if (n == null || !Number.isFinite(n)) return '';
  if (compact && Math.abs(n) >= 1e6) {
    for (const [v, s] of [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million']]) if (Math.abs(n) >= v) return `$${(n / v).toLocaleString('en-US', { maximumFractionDigits: 2 })}${s}`;
  }
  const a = Math.abs(n);
  const d = a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : 8;
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: a >= 1 && a < 1000 ? 2 : 0 })}`;
}
export const fmtPct = (n) => (n == null || !Number.isFinite(n) ? '' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2)}%`);
export const fmtCount = (n) => (n == null ? '' : n >= 1e9 ? `${(n / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 })} billion` : n >= 1e6 ? `${(n / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} million` : Math.round(n).toLocaleString('en-US'));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (iso) => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
export const asOfText = (iso) => (iso && iso.length > 10 ? `${longDate(iso)}, ${iso.slice(11, 16)} UTC` : longDate(iso));

// ---------- sources ----------
export function sourceInfo(id) {
  const s = getSources().get(id);
  const l = s && getLicenses().get(s.license_id);
  return s ? { id, name: s.short_name ?? s.publisher, publisher: s.publisher, dataset: s.dataset, url: s.url, license: l?.name, license_url: l?.url, license_id: s.license_id, cadence: s.cadence, as_of: s.as_of } : null;
}

// ---------- currencies ----------
const hist = (src, file = 'history.json') => readIf(`datasets/${src}/${file}`, null);
const getCatalog = once(() => readIf('data/currencies.json', { currencies: [] }).currencies);
const getEcb = once(() => hist('ecb-eurofxref'));
const getNbpA = once(() => hist('nbp-rates', 'history-a.json'));
const getNbpB = once(() => hist('nbp-rates', 'history-b.json'));
const assetRows = (src) => readIf(`datasets/${src}/assets.json`, []);

// Series of a currency's units per 1 US dollar, by date, from one source.
function usdSeries(code) {
  const ecb = getEcb();
  if (ecb && (ecb.rates[code] || code === 'EUR') && code !== 'USD') {
    const usd = ecb.rates.USD;
    const c = code === 'EUR' ? null : ecb.rates[code];
    const pts = ecb.dates.map((d, i) => [d, usd[i] && (code === 'EUR' ? 1 / usd[i] : c[i] != null ? c[i] / usd[i] : null)]).filter(([, v]) => v != null);
    if (pts.length && daysSince(pts.at(-1)[0], ecb.dates.at(-1)) <= 14) return { source_id: 'ecb-eurofxref', freq: 'daily', pts };
  }
  const a = getNbpA();
  if (a && code !== 'USD') {
    const usd = a.rates.USD;
    const c = code === 'PLN' ? null : a.rates[code];
    if (c || code === 'PLN') {
      const pts = a.dates.map((d, i) => [d, usd[i] && (code === 'PLN' ? usd[i] : c[i] != null ? usd[i] / c[i] : null)]).filter(([, v]) => v != null);
      if (pts.length && daysSince(pts.at(-1)[0], a.dates.at(-1)) <= 14) return { source_id: 'nbp-rates', table: 'A', freq: 'daily', pts };
    }
  }
  const b = getNbpB();
  if (a && b && b.rates[code]) {
    const usdByDate = new Map(a.dates.map((d, i) => [d, a.rates.USD[i]]));
    let lastUsd = null;
    const aDates = a.dates;
    let j = 0;
    const pts = [];
    b.dates.forEach((d, i) => {
      while (j < aDates.length && aDates[j] <= d) { if (usdByDate.get(aDates[j]) != null) lastUsd = usdByDate.get(aDates[j]); j++; }
      const v = b.rates[code][i];
      if (v != null && lastUsd) pts.push([d, lastUsd / v]);
    });
    if (pts.length && daysSince(pts.at(-1)[0], b.dates.at(-1)) <= 28) return { source_id: 'nbp-rates', table: 'B', freq: 'weekly', pts };
  }
  return null;
}
const daysSince = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

// A jump of more than 4x between two published rates is a break in the series, not a
// market move: a redenomination (a new unit with zeros removed) or a switch to a new
// official rate regime. History before the last break is dropped, and the date kept.
export function cutAtBreak(series) {
  if (!series) return series;
  const { pts } = series;
  let cut = 0;
  for (let i = 1; i < pts.length; i++) { const r = pts[i][1] / pts[i - 1][1]; if (r > 4 || r < 0.25) cut = i; }
  return cut ? { ...series, pts: pts.slice(cut), break_date: pts[cut][0] } : series;
}

function pctChange(pts, days) {
  if (!pts?.length) return null;
  const [lastD, lastV] = pts.at(-1);
  const target = new Date(Date.parse(lastD) - days * 864e5).toISOString().slice(0, 10);
  let base = null;
  for (const [d, v] of pts) { if (d <= target) base = v; else break; }
  if (base == null) return null;
  // Units per USD going down means the currency got stronger: report the change in the currency's value.
  return (base / lastV - 1) * 100;
}

export const getCurrencies = once(() => {
  const ecbRows = new Map(assetRows('ecb-eurofxref').map((r) => [r.asset_id, r]));
  const nbpRows = new Map(assetRows('nbp-rates').map((r) => [r.asset_id, r]));
  const eurUsd = usdSeries('EUR');
  return getCatalog().map((c) => {
    const series = c.code === 'USD' && eurUsd ? { source_id: 'ecb-eurofxref', freq: 'daily', pts: eurUsd.pts.map(([d]) => [d, 1]) } : cutAtBreak(usdSeries(c.code));
    const last = series?.pts.at(-1);
    const eurOnDate = eurUsd && last ? (eurUsd.pts.find(([d]) => d === last[0]) ?? eurUsd.pts.at(-1))[1] : null;
    const places = c.places.map(getEntity).filter(Boolean);
    const issuer = c.issuer_entity ? getEntity(c.issuer_entity) : null;
    const annualFrom = issuer ?? places[0];
    const annual = annualFrom && c.code !== 'USD' ? obsHistory(annualFrom.id, 'economy.exchange_rates').filter((o) => o.value_num > 0).sort((a, b) => String(a.period).localeCompare(String(b.period))) : [];
    const published = ecbRows.get(`currency:${c.code.toLowerCase()}`) ?? nbpRows.get(`currency:${c.code.toLowerCase()}`) ?? null;
    return {
      ...c, slug: c.code.toLowerCase(), places, issuer,
      series, // { source_id, table?, freq, pts: [[date, units per USD]] }
      per_usd: last?.[1] ?? null, date: last?.[0] ?? null,
      per_eur: last && eurOnDate ? last[1] / eurOnDate : null,
      usd_value: last ? 1 / last[1] : null,
      change: series && c.code !== 'USD' ? { d7: pctChange(series.pts, 7), d30: pctChange(series.pts, 30), y1: pctChange(series.pts, 365), y5: pctChange(series.pts, 365 * 5) } : null,
      published, annual,
    };
  }).sort((a, b) => a.code.localeCompare(b.code));
});
export const getCurrency = (code) => getCurrencies().find((c) => c.code === code.toUpperCase());
export const MAJORS = ['USD', 'EUR', 'JPY', 'GBP', 'CNY', 'CHF', 'CAD', 'AUD', 'INR', 'MXN', 'KRW', 'BRL'];
export const pairPaths = once(() => MAJORS.flatMap((a) => MAJORS.filter((b) => b !== a && crossSeries(a, b)?.length > 1).map((b) => `${a.toLowerCase()}-to-${b.toLowerCase()}`)));

// Units of `to` per 1 `from`, over the dates both have.
export function crossSeries(from, to) {
  const A = getCurrency(from), B = getCurrency(to);
  if (!A?.series || !B?.series) return null;
  const bMap = new Map(B.series.pts);
  const pts = A.series.pts.filter(([d]) => bMap.has(d)).map(([d, a]) => [d, bMap.get(d) / a]);
  return pts.length ? pts : null;
}

// Average, high and low of a cross rate in each calendar year, with the change in the average
// from the year before; and the month whose average moved most from the month before.
export function yearlyRates(pts) {
  const stats = (n) => [...Map.groupBy(pts, ([d]) => d.slice(0, n))].map(([key, xs]) => { const v = xs.map((p) => p[1]); return { key, avg: v.reduce((a, b) => a + b, 0) / v.length, hi: Math.max(...v), lo: Math.min(...v) }; });
  const withChange = (xs) => xs.map((x, i) => ({ ...x, change: i ? (x.avg / xs[i - 1].avg - 1) * 100 : null }));
  const months = withChange(stats(7)).slice(1);
  return { years: withChange(stats(4)), biggest: months.reduce((m, x) => (!m || Math.abs(x.change) > Math.abs(m.change) ? x : m), null) };
}

// The newest rate date across currency sources (for "as of" on hubs).
export const fxAsOf = () => getCurrencies().reduce((m, c) => (c.date && c.date > m ? c.date : m), '');

// Compact table of the latest rates, embedded in converter widgets.
export const converterRates = once(() => Object.fromEntries(getCurrencies().filter((c) => c.per_usd).map((c) => [c.code, Number(c.per_usd.toPrecision(8))])));

// ---------- crypto ----------
export const getCoinCatalog = once(() => readIf('data/coins.json', { coins: [], excluded: [] }));
const getCoinRows = once(() => {
  const m = new Map();
  for (const r of assetRows('coingecko')) {
    const id = r.asset_id.replace(/^crypto:/, '');
    if (!m.has(id)) m.set(id, {});
    m.get(id)[r.field_key.replace(/^finance\./, '')] = r;
  }
  return m;
});
const getCoinHist = once(() => hist('coingecko'));
const getCoinDetails = once(() => readIf('datasets/coingecko/details.json', {}));

export const getCoins = once(() => {
  const rows = getCoinRows();
  const h = getCoinHist();
  const det = getCoinDetails();
  const list = getCoinCatalog().coins.map((c) => {
    const r = rows.get(c.id) ?? {};
    const v = (k) => r[k]?.value_num ?? null;
    const pts = h?.rates[c.id] ? h.dates.map((d, i) => [d, h.rates[c.id][i]]).filter(([, x]) => x != null) : [];
    return {
      ...c, slug: c.id, details: det[c.id] ?? null, pts,
      price: v('price_usd'), market_cap: v('market_cap_usd'), fdv: v('fully_diluted_value_usd'), volume: v('volume_24h_usd'),
      ch24: v('change_24h_pct'), ch7: v('change_7d_pct'), ch30: v('change_30d_pct'), ch1y: v('change_1y_pct'),
      circulating: v('circulating_supply'), total: v('total_supply'), max: v('max_supply'),
      ath: v('all_time_high_usd'), ath_note: r.all_time_high_usd?.note ?? null, atl: v('all_time_low_usd'), atl_note: r.all_time_low_usd?.note ?? null,
      as_of: r.price_usd?.as_of ?? null, url: r.price_usd?.url ?? `https://www.coingecko.com/en/coins/${c.id}`,
    };
  });
  // Rank among the coins we cover, by market cap.
  [...list].filter((c) => c.market_cap).sort((a, b) => b.market_cap - a.market_cap).forEach((c, i) => { c.rank = i + 1; });
  return list.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.name.localeCompare(b.name));
});
export const getCoin = (id) => getCoins().find((c) => c.id === id);
export const cryptoAsOf = () => getCoins().reduce((m, c) => (c.as_of && c.as_of > m ? c.as_of : m), '');
export const coinPath = (c) => `/crypto/${c.slug}/`;
export const currencyPath = (c) => `/currencies/${c.slug}/`;
export const financeUrl = (p) => `${SITE}${p}`;

// Stablecoins and tokenized gold say what they track; link USD-pegged coins to the dollar page.
export const peggedCurrency = (c) => (c.pegged_to === 'USD' ? getCurrency('USD') : null);

// ---------- images ----------
// The flag that stands for a currency: its issuing country, or the only place that
// uses it, or the EU flag for the euro. Shared currencies with no single issuer (CFA
// francs, East Caribbean dollar) get none, so no one country's flag stands for all.
export function currencyFlag(c) {
  const e = c.issuer ?? (c.places.length === 1 || c.places[0]?.id === 'european-union' ? c.places[0] : null);
  const f = e && getMedia(e.id).flag;
  return f ? { path: f.path, alt: `Flag of ${e.name}`, entity: e } : null;
}
// Share image (1200x630) for a finance page, made by scripts/media/build-finance-cards.mjs.
export const FINANCE_CARD_DIR = '/media/cards/finance';
export function financeCard(name, alt) {
  const p = `${FINANCE_CARD_DIR}/${name}.jpg`;
  return fs.existsSync(path.join(ROOT, 'public', p)) ? { path: p, width: 1200, height: 630, alt } : undefined;
}

// The currency a place uses (its first listed currency), for links from country pages.
const getByPlace = once(() => { const m = new Map(); for (const c of getCurrencies()) for (const p of c.places) if (!m.has(p.id)) m.set(p.id, c); return m; });
export const currencyOfPlace = (entityId) => getByPlace().get(entityId) ?? null;
