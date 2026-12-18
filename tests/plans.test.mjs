// Paid API plans (src/lib/plans.js), API keys (src/api/keys.js), the plan gate on the
// static calendar and advisory files (src/api/gate.js) and the MCP server's paid tools.
// The gate and MCP tests read the built API from dist/ and skip without a build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PLANS, holidayYearAllowed, changeLogSince, trimCalendar, CHECKOUT_ENABLED } from '../src/lib/plans.js';
import { authenticate, keyFrom } from '../src/api/keys.js';
import { KEYS } from '../src/api/key-registry.js';
import { createGate } from '../src/api/gate.js';
import { handleRequest } from '../src/mcp/server.js';
import { pricingStrings, pricingLangs } from '../src/i18n/pricing.js';
import { TEST_ENV, KEY_BUILDER, KEY_BUSINESS, KEY_EXPIRED, withKey } from './lib/test-keys.mjs';

const DIST = path.resolve('dist');
const built = fs.existsSync(path.join(DIST, 'v1/calendars/china.json'));
const readJson = async (p) => JSON.parse(fs.readFileSync(path.join(DIST, p), 'utf8'));
const NOW = Date.parse('2026-12-18T12:00:00Z');
const req = (u, key) => new Request(`https://diplomatica.io${u}`, key ? withKey(key) : {});

test('the V1 matrix: prices, allowances and features', () => {
  assert.deepEqual([PLANS.builder.price.monthly, PLANS.builder.price.yearly, PLANS.business.price.monthly, PLANS.business.price.yearly], [29, 290, 99, 990]);
  assert.deepEqual([PLANS.free.monthly_requests, PLANS.builder.monthly_requests, PLANS.business.monthly_requests], [null, 50000, 500000]);
  assert.equal(PLANS.free.workdays, false);
  assert.deepEqual(PLANS.free.advisories.issuers, ['us', 'uk']);
  assert.equal(PLANS.business.offline_caching, true);
  assert.equal(CHECKOUT_ENABLED, false, 'Stripe checkout stays off until Jed connects Stripe');
  assert.equal(holidayYearAllowed('free', 2026, NOW), true);
  assert.equal(holidayYearAllowed('free', 2027, NOW), false);
  assert.equal(holidayYearAllowed('builder', 2021, NOW), true);
  assert.equal(holidayYearAllowed('builder', 2020, NOW), false);
  assert.equal(holidayYearAllowed('builder', 2030, NOW), true);
  assert.equal(holidayYearAllowed('business', 1990, NOW), true);
  assert.equal(changeLogSince('free', NOW), undefined);
  assert.equal(changeLogSince('builder', NOW), '2025-12-18');
  assert.equal(changeLogSince('business', NOW), null);
});

test('keys: header forms, unknown, expired and malformed keys', async () => {
  assert.equal(keyFrom(new Request('https://x/', { headers: { authorization: 'Bearer abc' } })), 'abc');
  assert.equal(keyFrom(new Request('https://x/', { headers: { 'x-api-key': 'def' } })), 'def');
  assert.equal(keyFrom(new Request('https://x/?api_key=ghi')), 'ghi');
  assert.equal((await authenticate(req('/'), TEST_ENV, NOW)).plan.id, 'free');
  assert.equal((await authenticate(req('/', KEY_BUILDER), TEST_ENV, NOW)).plan.id, 'builder');
  assert.equal((await authenticate(req('/', KEY_BUSINESS), TEST_ENV, NOW)).plan.id, 'business');
  assert.equal((await authenticate(req('/', KEY_EXPIRED), TEST_ENV, NOW)).error.code, 'expired_api_key');
  assert.equal((await authenticate(req('/', 'dpk_test_' + 'x'.repeat(32)), TEST_ENV, NOW)).error.code, 'invalid_api_key');
  assert.equal((await authenticate(req('/', 'nonsense'), TEST_ENV, NOW)).error.status, 401);
});

test('the key registry holds only hashes with neutral labels', () => {
  const ids = new Set();
  for (const k of KEYS) {
    assert.match(k.hash, /^[0-9a-f]{64}$/, k.id);
    assert.match(k.id, /^(owner|sandbox|live|test)-[a-z0-9-]+$/, `${k.id}: use neutral labels, never company names (public repo)`);
    assert.ok(['builder', 'business'].includes(k.plan), k.id);
    assert.match(k.expires, /^\d{4}-\d{2}-\d{2}$/, k.id);
    assert.ok(!ids.has(k.id), `duplicate ${k.id}`); ids.add(k.id);
  }
  assert.ok(!/dpk_(live|test)_[A-Za-z0-9]{32}/.test(fs.readFileSync('src/api/key-registry.js', 'utf8')), 'a raw key is in the registry');
});

test('trimCalendar keeps only the years a plan may read', () => {
  const raw = { entity: { id: 'x' }, years: [2025, 2026, 2027].map((year) => ({ year, source_id: 's' })), days: [{ date: '2025-01-01', source_id: 's' }, { date: '2026-01-01', source_id: 's' }, { date: '2027-01-01', source_id: 's' }], sources: { s: {} } };
  const free = trimCalendar(raw, 'free', NOW);
  assert.deepEqual(free.years.map((y) => y.year), [2026]);
  assert.deepEqual(free.days.map((d) => d.date), ['2026-01-01']);
  assert.match(free.plan.note, /2025, 2027/);
  assert.equal(trimCalendar(raw, 'business', NOW).days.length, 3);
});

test('gate: calendars and advisories by plan', { skip: !built && 'no dist/ build' }, async () => {
  const gate = createGate(readJson, TEST_ENV, () => NOW);
  const get = async (u, key) => { const r = await gate(req(u, key)); return { status: r.status, body: await r.json(), plan: r.headers.get('x-diplomatica-plan'), cache: r.headers.get('cache-control') }; };
  const free = await get('/v1/calendars/china.json');
  assert.equal(free.status, 200);
  assert.equal(free.plan, 'free');
  assert.deepEqual(free.body.years.map((y) => y.year), [2026]);
  assert.ok(free.body.days.every((d) => d.date.startsWith('2026')));
  const paid = await get('/v1/calendars/china.json', KEY_BUILDER);
  assert.ok(paid.body.years.some((y) => y.year === 2027));
  assert.match(paid.cache, /private/);
  assert.equal((await get('/v1/calendars/status.json')).status, 200);
  assert.equal((await get('/v1/calendars/china.json', KEY_EXPIRED)).status, 401);
  assert.equal((await get('/v1/calendars/atlantis.json')).status, 404);

  const idx = await get('/v1/advisories.json');
  assert.ok(idx.body.data.every((p) => p.advisories.every((a) => ['us', 'uk'].includes(a.issuer)) && !p.consensus));
  assert.deepEqual(idx.body.issuers.map((i) => i.id), ['us', 'uk']);
  const idxPaid = await get('/v1/advisories.json', KEY_BUILDER);
  assert.ok(idxPaid.body.data.some((p) => p.advisories.some((a) => a.issuer === 'jp')));
  const place = await get('/v1/advisories/georgia.json');
  assert.equal(place.body.history, undefined);
  assert.ok(place.body.advisories.length <= 2);
  assert.ok((await get('/v1/advisories/georgia.json', KEY_BUSINESS)).body.history.length > 0);
  assert.equal((await get('/v1/advisories/changes.json')).status, 401);
  assert.equal((await get('/v1/advisories/changes.json', KEY_BUILDER)).status, 200);
});

test('MCP: core tools stay free, paid tools need a key', { skip: !built && 'no dist/ build' }, async () => {
  const call = async (name, args, key) => {
    const r = await handleRequest(new Request('https://diplomatica.io/mcp', { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), readJson, TEST_ENV);
    return { status: r.status, body: await r.json() };
  };
  assert.equal((await call('get_country', { country: 'japan' })).body.result.isError, false);
  const wd = await call('is_working_day', { country: 'china', date: '2027-01-31' });
  assert.equal(wd.body.result.isError, true);
  assert.match(wd.body.result.content[0].text, /Builder or Business API key/);
  const wdPaid = await call('is_working_day', { country: 'china', date: '2027-01-31' }, KEY_BUILDER);
  assert.equal(wdPaid.body.result.structuredContent.working, true);
  const adv = await call('get_travel_advisories', { country: 'georgia' });
  assert.ok(adv.body.result.structuredContent.advisories.every((a) => ['United States', 'United Kingdom'].includes(a.government)));
  const advPaid = await call('get_travel_advisories', { country: 'georgia' }, KEY_BUSINESS);
  assert.ok(advPaid.body.result.structuredContent.advisories.length >= 3);
  assert.equal((await call('get_advisory_history', { country: 'georgia' })).body.result.isError, true);
  assert.equal((await call('get_country', { country: 'japan' }, KEY_EXPIRED)).status, 401);
});

test('pricing page strings have the same keys in every language', () => {
  const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.length : v && typeof v === 'object' ? shape(v) : typeof v]));
  const en = shape(pricingStrings('en'));
  assert.equal(pricingLangs().length, 9);
  for (const l of pricingLangs()) assert.deepEqual(shape(pricingStrings(l)), en, l);
});
