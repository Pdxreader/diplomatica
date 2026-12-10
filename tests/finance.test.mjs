// Finance refresh scripts and catalogs. Fixtures only, so this runs offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergeHistory, latestOf, sig } from '../scripts/finance/lib.mjs';
import { parseEcb, assetRows as ecbRows } from '../scripts/finance/ecb.mjs';
import { parseNbp, ranges } from '../scripts/finance/nbp.mjs';
import { marketRows, newcomers } from '../scripts/finance/coingecko.mjs';
import { currencyOf } from '../scripts/finance/build-currencies.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url)));

test('ECB CSV rows become per-currency series; stopped currencies get no current rate', () => {
  const csv = [
    { FREQ: 'D', CURRENCY: 'USD', CURRENCY_DENOM: 'EUR', EXR_TYPE: 'SP00', TIME_PERIOD: '2026-12-09', OBS_VALUE: '1.0512' },
    { FREQ: 'D', CURRENCY: 'USD', CURRENCY_DENOM: 'EUR', EXR_TYPE: 'SP00', TIME_PERIOD: '2026-12-10', OBS_VALUE: '1.0498' },
    { FREQ: 'D', CURRENCY: 'RUB', CURRENCY_DENOM: 'EUR', EXR_TYPE: 'SP00', TIME_PERIOD: '2022-03-01', OBS_VALUE: '117.3' },
    { FREQ: 'D', CURRENCY: 'JPY', CURRENCY_DENOM: 'EUR', EXR_TYPE: 'SP00', TIME_PERIOD: '2026-12-10', OBS_VALUE: '' },
  ];
  const hist = mergeHistory(null, parseEcb(csv));
  assert.deepEqual(hist.dates, ['2022-03-01', '2026-12-09', '2026-12-10']);
  assert.deepEqual(hist.rates.USD, [null, 1.0512, 1.0498]);
  const rows = ecbRows(hist, '2026-12-10');
  assert.deepEqual(rows.map((r) => r.asset_id), ['currency:usd']);
  assert.equal(rows[0].value, 1.0498);
  assert.equal(rows[0].license_id, 'ecb-reuse');
});

test('history merge keeps old dates, lets new values win and trims to the start date', () => {
  const old = { dates: ['2020-12-31', '2021-01-04', '2021-01-05'], rates: { USD: [1.2, 1.22, 1.23] } };
  const h = mergeHistory(old, { USD: { '2021-01-05': 1.231, '2021-01-06': 1.24 }, GBP: { '2021-01-06': 0.9 } }, { from: '2021-01-01' });
  assert.deepEqual(h.dates, ['2021-01-04', '2021-01-05', '2021-01-06']);
  assert.deepEqual(h.rates.USD, [1.22, 1.231, 1.24]);
  assert.deepEqual(h.rates.GBP, [null, null, 0.9]);
  assert.deepEqual(latestOf(h).GBP, { date: '2021-01-06', value: 0.9 });
  assert.equal(sig(0.000012345678, 4), 0.00001235);
});

test('NBP tables parse and date ranges stay under 93 days', () => {
  const p = parseNbp([{ effectiveDate: '2026-12-09', rates: [{ code: 'usd', mid: 3.71 }, { code: 'XDR', mid: 0 }] }]);
  assert.deepEqual(p, { USD: { '2026-12-09': 3.71 } });
  const r = ranges('2021-01-01', '2021-12-31');
  for (const [a, b] of r) assert.ok((Date.parse(b) - Date.parse(a)) / 864e5 <= 92);
  assert.equal(r[0][0], '2021-01-01');
  assert.equal(r.at(-1)[1], '2021-12-31');
});

test('CoinGecko rows carry the display-only license and round sensibly', () => {
  const rows = marketRows([{ id: 'bitcoin', current_price: 97123.456789123, price_change_percentage_24h_in_currency: -1.23456, max_supply: 21000000, ath: 126000, ath_date: '2025-10-06T00:00:00Z', last_updated: '2026-12-10T21:15:03.123Z' }], '2026-12-10T21:20Z');
  const price = rows.find((r) => r.field_key === 'finance.price_usd');
  assert.equal(price.value, 97123.457);
  assert.equal(price.as_of, '2026-12-10T21:15Z');
  assert.equal(price.license_id, 'coingecko-api');
  assert.equal(rows.find((r) => r.field_key === 'finance.change_24h_pct').value, -1.23);
  assert.equal(rows.find((r) => r.field_key === 'finance.all_time_high_usd').note, 'Reached 2025-10-06');
  assert.deepEqual(newcomers([{ id: 'bitcoin' }, { id: 'dogecoin' }, { id: 'newcoin', symbol: 'new', name: 'New', market_cap_rank: 40 }], { coins: [{ id: 'bitcoin' }], excluded: [{ id: 'dogecoin' }] }).map((c) => c.id), ['newcoin']);
});

test('coin catalog: unique ids, an explainer for each, no meme coins listed', () => {
  const c = read('data/coins.json');
  const ids = c.coins.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 50, `only ${ids.length} coins`);
  const excluded = new Set(c.excluded.map((x) => x.id));
  for (const x of c.coins) {
    assert.match(x.id, /^[a-z0-9-]+$/);
    assert.ok(!excluded.has(x.id), `${x.id} is both listed and excluded`);
    assert.ok(x.about.length > 120 && x.symbol && x.name && x.kind, `${x.id} needs an explainer`);
    assert.ok(!/\b(you should|good investment|investment advice|to the moon|guaranteed (returns?|profits?))\b/i.test(x.about), `${x.id}: explainer reads like advice`);
  }
  for (const meme of ['dogecoin', 'shiba-inu', 'pepe']) assert.ok(!ids.includes(meme));
});

test('currency catalog: ISO codes, every listed place exists, Factbook codes corrected', () => {
  const entities = new Set(read('data/entities.json').map((e) => e.id));
  const cur = read('data/currencies.json').currencies;
  const codes = new Set(cur.map((c) => c.code));
  for (const c of cur) {
    assert.match(c.code, /^[A-Z]{3}$/);
    for (const p of c.places) assert.ok(entities.has(p), `${c.code}: unknown place ${p}`);
  }
  for (const old of ['RMB', 'VEB', 'ZWD', 'BGN', 'ANG']) assert.ok(!codes.has(old), `${old} should be corrected`);
  assert.ok(cur.find((c) => c.code === 'EUR').places.includes('bulgaria'));
  assert.equal(currencyOf('Chinese yuan (RMB) per US dollar -'), 'CNY');
  assert.ok(cur.find((c) => c.code === 'USD').places.length >= 10);
});

test('finance field keys are unique and namespaced', () => {
  const keys = read('data/finance-fields.json').map((f) => f.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.match(k, /^finance\.[a-z0-9_]+$/);
});

test('crypto stays off classroom pages', () => {
  const dir = new URL('../src/pages/teach/', import.meta.url);
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(astro|js)$/.test(f));
  for (const f of files) assert.ok(!/href=["'`]\/crypto\//.test(fs.readFileSync(new URL(f, dir), 'utf8')), `teach/${f} links to crypto pages`);
  assert.ok(!/\/crypto\//.test(fs.readFileSync(new URL('../src/lib/lessons.js', import.meta.url), 'utf8')));
});

test('a fourfold jump cuts the currency history (redenomination)', async () => {
  const { cutAtBreak } = await import('../src/lib/finance.js');
  const s = cutAtBreak({ pts: [['2025-01-01', 13000], ['2025-06-01', 13100], ['2025-06-08', 131], ['2025-07-01', 130]] });
  assert.equal(s.break_date, '2025-06-08');
  assert.equal(s.pts.length, 2);
  assert.equal(cutAtBreak({ pts: [['a', 1], ['b', 2]] }).break_date, undefined);
});
