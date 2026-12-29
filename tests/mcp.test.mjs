import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { handleRequest, TOOLS } from '../src/mcp/server.js';

// Reads the built API from dist/ (run `npm run build` first); skips when there is no build.
const DIST = path.join(process.cwd(), 'dist');
const built = fs.existsSync(path.join(DIST, 'v1/entities.json'));
const loadJson = async (p) => JSON.parse(fs.readFileSync(path.join(DIST, p), 'utf8'));
const call = async (body) => {
  const res = await handleRequest(new Request('https://diplomatica.io/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), loadJson);
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
};
const tool = async (name, args) => (await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })).body.result;

test('initialize, tools/list and notifications follow the MCP handshake', async () => {
  const init = await call({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
  assert.equal(init.body.result.protocolVersion, '2025-06-18');
  assert.equal(init.body.result.serverInfo.name, 'diplomatica-factbook');
  assert.equal((await call({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  const list = await call({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(list.body.result.tools.map((t) => t.name), TOOLS.map((t) => t.name));
  assert.ok(TOOLS.every((t) => t.annotations.readOnlyHint));
  assert.equal((await call({ jsonrpc: '2.0', id: 3, method: 'nope' })).body.error.code, -32601);
});

test('GET is refused with 405, as the spec allows for servers without SSE', async () => {
  const res = await handleRequest(new Request('https://diplomatica.io/mcp'), loadJson);
  assert.equal(res.status, 405);
});

test('tools return cited facts', { skip: !built && 'no dist/ build' }, async () => {
  const s = await tool('search_countries', { query: 'JPN' });
  assert.equal(s.structuredContent.results[0].id, 'japan');
  const c = await tool('get_country', { country: 'Japan' });
  const pop = c.structuredContent.facts.find((f) => f.field === 'people.population');
  assert.ok(pop.period && pop.source && pop.license && pop.cite && pop.url.includes('#people.population'));
  const f = await tool('get_facts', { countries: ['france', 'DE'], fields: ['government.capital'] });
  assert.deepEqual(f.structuredContent.results.map((r) => r.facts[0].value.name), ['Paris', 'Berlin']);
  const r = await tool('rank_countries', { field: 'people.population', limit: 3 });
  assert.equal(r.structuredContent.results.length, 3);
  assert.equal(r.structuredContent.results[0].rank, 1);
  const lf = await tool('list_fields', { query: 'gdp', rankable_only: true });
  assert.ok(lf.structuredContent.count > 0);
  const rc = await tool('recent_changes', { limit: 3 });
  assert.ok(rc.structuredContent.results.length > 0 && rc.structuredContent.results.every((e) => e.date && e.title && e.cite));
  const il = await tool('recent_changes', { country: 'Israel', type: 'leader' });
  assert.ok(il.structuredContent.results.every((e) => e.type === 'leader' && e.changes.every((c) => c.current.source && c.current.license)));
  const aa = await tool('get_advisory_alerts', { limit: 5 });
  assert.ok(aa.structuredContent.results.length > 0 && aa.structuredContent.results.every((a) => a.kind && a.after && a.government && a.country) && aa.structuredContent.feed);
  const ab = await tool('get_advisory_alerts', { country: 'Barbados', levels_only: true });
  assert.ok(ab.structuredContent.feed.endsWith('/v1/advisories/alerts/barbados.xml') && ab.structuredContent.results.every((a) => a.entity_id === 'barbados' && a.kind !== 'updated'));
  const ft = await tool('get_food_trade', { crop: 'wheat', measure: 'exports', limit: 5 });
  assert.equal(ft.structuredContent.results.length, 5);
  assert.ok(ft.structuredContent.results[0].tonnes > 1e6 && ft.structuredContent.cite && ft.structuredContent.license);
  const fc = await tool('get_food_trade', { country: 'Brazil', crop: 'soybeans' });
  assert.equal(fc.structuredContent.crops[0].production.world_rank, 1);
  const fe = await tool('get_food_trade', { country: 'France', crop: 'wheat' });
  assert.ok(fe.isError || fe.structuredContent.eu_note);
  const bad = await tool('get_country', { country: 'Atlantis' });
  assert.equal(bad.isError, true);
});

test('every tool argument has a description', () => {
  for (const tool of TOOLS) {
    for (const [name, schema] of Object.entries(tool.inputSchema.properties ?? {})) {
      assert.ok(schema.description, `${tool.name}.${name} has no description`);
    }
  }
});

test('server card and AI catalog describe the remote server (SEP-2127)', async () => {
  const { serverCard } = await import('../src/pages/mcp/server-card.js');
  const { SERVER_INFO } = await import('../src/mcp/server.js');
  const serverJson = JSON.parse(fs.readFileSync('server.json', 'utf8'));
  const card = serverCard();
  assert.equal(card.$schema, 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json');
  assert.equal(card.name, serverJson.name);
  assert.equal(card.version, SERVER_INFO.version);
  assert.ok(card.description && card.remotes[0].type === 'streamable-http' && card.remotes[0].url === 'https://diplomatica.io/mcp');
  assert.ok(card.remotes[0].supportedProtocolVersions.includes('2025-11-25'));
  const { GET } = await import('../src/pages/.well-known/ai-catalog.json.js');
  const catalog = await GET().json();
  assert.equal(catalog.entries[0].type, 'application/mcp-server-card+json');
  assert.equal(catalog.entries[0].url, 'https://diplomatica.io/mcp/server-card');
  // Required by the Agentic Resource Discovery spec, which Lighthouse checks.
  assert.ok(catalog.entries.every((e) => e.displayName && e.representativeQueries.length >= 2 && e.representativeQueries.length <= 5));
});

test('every OpenAPI operation has a tag and the spec names a contact', { skip: !built && 'no dist/ build' }, () => {
  const spec = JSON.parse(fs.readFileSync(path.join(DIST, 'v1/openapi.json'), 'utf8'));
  const names = new Set(spec.tags.map((t) => t.name));
  for (const [p, item] of Object.entries(spec.paths)) for (const [m, op] of Object.entries(item)) assert.ok(op.tags?.length && names.has(op.tags[0]), `${m} ${p}`);
  assert.equal(spec.info.contact.email, 'hello@diplomatica.io');
});

test('business-day tools take a state or province', { skip: !built && 'no dist/ build' }, async () => {
  const parse = (r) => JSON.parse(r.content[0].text);
  let r = parse(await tool('is_working_day', { country: 'US-CA', date: '2027-03-31' }));
  assert.equal(r.working, false);
  assert.equal(r.place, 'US-CA');
  r = parse(await tool('is_working_day', { country: 'germany', region: 'Bayern', date: '2027-05-27' }));
  assert.equal(r.working, false);
  r = parse(await tool('get_holiday_calendar', { country: 'united-states', year: 2027 }));
  assert.ok(r.regions.length >= 50);
  assert.ok(r.regional_holidays.some((h) => h.name === 'Farmworkers Day' && h.places.includes('US-CA')));
  r = await tool('is_working_day', { country: 'US', region: 'Atlantis', date: '2027-03-31' });
  assert.equal(r.isError, true);
});

test('a limit outside the schema never returns more than asked for', { skip: !built && 'no dist/ build' }, async () => {
  const cases = [['search_countries', {}, 10, 261], ['rank_countries', { field: 'people.population' }, 10, 200], ['recent_changes', {}, 10, 50], ['get_advisory_alerts', {}, 20, 100], ['get_food_trade', { crop: 'wheat' }, 10, 200]];
  for (const [name, args, fallback, max] of cases) {
    const rows = async (limit) => (await tool(name, { ...args, limit })).structuredContent.results.length;
    const all = await rows(max);
    assert.ok(all > 1 && all <= max, name);
    for (const bad of [-1, -3, 0, 0.5]) assert.equal(await rows(bad), 1, `${name} limit ${bad}`);
    for (const none of [undefined, null, '', 'many']) assert.equal(await rows(none), Math.min(fallback, all), `${name} limit ${none}`);
    assert.equal(await rows('2'), 2, `${name} limit "2"`);
    assert.equal(await rows(1e9), all, `${name} huge limit`);
  }
});

test('everyday country names reach the right country, and unclear ones are refused', { skip: !built && 'no dist/ build' }, async () => {
  const idOf = async (country) => (await tool('get_country', { country })).structuredContent?.country.id ?? null;
  // "UK" used to return Ukraine, "America" American Samoa and an empty name Afghanistan.
  for (const [q, id] of [['UK', 'united-kingdom'], ['America', 'united-states'], ['U.S.', 'united-states'], ['United States of America', 'united-states'], ['EU', 'european-union'], ['Czech Republic', 'czechia'], ['Czech', 'czechia'], ['Antigua & Barbuda', 'antigua-and-barbuda'], ['Antigua', 'antigua-and-barbuda'], ['DE', 'germany'], ['Alemania', 'germany'], ['Niger', 'niger']]) assert.equal(await idOf(q), id, q);
  for (const q of ['', '  ', '!!!', undefined, 'United', 'Congo', 'Korea', 'South']) assert.equal(await idOf(q), null, `${q}`);
  assert.match((await tool('get_country', { country: 'Korea' })).content[0].text, /south-korea.*north-korea/);
  assert.equal((await tool('search_countries', { query: 'UK' })).structuredContent.results[0].id, 'united-kingdom');
  const { PLACE_ALIASES, AMBIGUOUS_NAMES } = await import('../src/lib/place-aliases.js');
  const list = (await loadJson('/v1/entities.json')).data;
  const ids = new Set(list.map((e) => e.id));
  for (const id of [...Object.values(PLACE_ALIASES), ...Object.values(AMBIGUOUS_NAMES).flat()]) assert.ok(ids.has(id), id);
  // An alias must not be some other country's code.
  for (const [a, id] of Object.entries(PLACE_ALIASES)) for (const e of list) if ([e.iso2, e.iso3].some((c) => c?.toLowerCase() === a)) assert.equal(e.id, id, a);
});

test('arguments outside the fixed choices are errors, never a quiet default', { skip: !built && 'no dist/ build' }, async () => {
  for (const [name, args] of [
    ['get_country', { country: 'japan', categories: ['nonsense'] }], ['list_fields', { category: 'nonsense' }],
    ['rank_countries', { field: 'people.population', order: 'ascending' }], ['get_food_trade', { crop: 'wheat', measure: 'export' }], ['get_food_trade', { crop: 'cheese' }],
    ['recent_changes', { type: 'leaders' }], ['get_advisory_history', { country: 'japan', issuer: 'xx' }], ['get_advisory_history', { country: 'japan', since: 'soon' }],
    ['get_advisory_alerts', { issuer: 'xx' }], ['get_advisory_alerts', { since: '2026-13-45' }], ['add_working_days', { country: 'US', date: '2027-01-04', days: null }],
    ['get_local_time', { place: 'japan', at: '2027-01-20T15:00' }], ['get_local_time', { place: 'japan', at: '2027-02-30T10:00:00Z' }],
  ]) {
    const r = await tool(name, args);
    assert.equal(r.isError, true, `${name} ${JSON.stringify(args)}`);
    assert.doesNotMatch(r.content[0].text, /could not be read/, name);
  }
  assert.ok((await tool('get_country', { country: 'japan', categories: ['Economy'] })).structuredContent.facts.economy.length > 10);
  assert.equal((await tool('get_food_trade', { crop: 'palm oil' })).structuredContent.crop, 'palm_oil');
  assert.ok((await tool('get_travel_advisories', { min_level: 0 })).structuredContent.count > 100);
  assert.equal((await tool('rank_countries', { field: 'people.population', limit: 1 })).structuredContent.results[0].country, 'India');
});

test('every government with travel advice can be picked as issuer', { skip: !built && 'no dist/ build' }, async () => {
  const ids = (await loadJson('/v1/advisories/alerts.json')).issuers.map((i) => i.id).sort();
  for (const name of ['get_advisory_history', 'get_advisory_alerts']) assert.deepEqual([...TOOLS.find((t) => t.name === name).inputSchema.properties.issuer.enum].sort(), ids, name);
  const h = (await tool('get_advisory_history', { country: 'albania', issuer: 'nz' })).structuredContent.history;
  assert.ok(h.length && h.every((x) => x.issuer === 'nz'));
});

test('local time gives offsets for the instant asked about', { skip: !built && 'no dist/ build' }, async () => {
  const at = async (place, t) => (await tool('get_local_time', { place, at: t })).structuredContent;
  const syd = await at('sydney', '2027-01-20T15:00:00Z');
  // Melbourne is on summer time in January; its standard offset (UTC+10) used to be listed.
  assert.equal(syd.other_time_zones.find((z) => z.zone === 'Australia/Melbourne').utc_offset, 'UTC+11:00');
  assert.equal((await at('Canada', '2027-01-20T15:00:00Z')).other_time_zones.find((z) => z.zone === 'America/St_Johns').utc_offset, 'UTC-03:30');
  assert.equal((await at('Tokyo', '2027-01-20T15:00:00Z')).id, 'japan');
  assert.equal((await at('america/chicago', '2027-01-20T15:00:00Z')).id, 'united-states');
  const ie = [await at('ireland', '2027-01-20T15:00:00Z'), await at('ireland', '2027-07-20T15:00:00Z')];
  assert.deepEqual(ie.map((x) => [x.standard_offset_minutes, x.utc_offset_minutes, x.daylight_saving_now]), [[0, 0, false], [0, 60, true]]);
  // Outside the years with holiday lists the answer says so.
  const far = await at('japan', '2031-01-01T00:00:00Z');
  assert.ok(far.holidays_note && far.next_public_holiday === null);
  assert.equal(syd.holidays_note, undefined);
});

test('malformed JSON-RPC gets an error, not a crash', async () => {
  assert.equal((await call(null)).body.error.code, -32600);
  assert.equal((await call([null])).body[0].error.code, -32600);
  assert.equal((await call([])).status, 400);
  assert.equal((await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: null })).body.error.code, -32602);
  for (const name of ['toString', 'constructor', '__proto__']) assert.equal((await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name } })).body.error.code, -32602, name);
  assert.equal((await call({ jsonrpc: '2.0', id: 1, result: {} })).status, 202);
});

test('a fact with no data year says what date it stood at', { skip: !built && 'no dist/ build' }, async () => {
  // Niger's Background used to be cited as "(1917)", from "the Tuareg uprising (1916-1917)".
  const f = (await tool('get_facts', { countries: 'niger', fields: 'intro.background' })).structuredContent.results[0].facts[0];
  assert.equal(f.period, undefined);
  assert.equal(f.as_of, '2026-01');
  assert.doesNotMatch(f.cite, /\(1917\)/);
});

test('a dead link with broken % codes still resolves', { skip: !built && 'no dist/ build' }, async () => {
  assert.equal((await tool('resolve_cia_factbook_link', { url: 'https://www.cia.gov/%E0%A4%A' })).isError, false);
});

test('list arguments also accept one value or a list written as text', { skip: !built && 'no dist/ build' }, async () => {
  const ids = async (countries, fields = 'people.population') => { const r = await tool('get_facts', { countries, fields }); return r.isError ? r.content[0].text : r.structuredContent.results.map((x) => x.id); };
  assert.deepEqual(await ids('japan'), ['japan']);
  assert.deepEqual(await ids('japan, DE'), ['japan', 'germany']);
  assert.deepEqual(await ids('["japan", "DE"]'), ['japan', 'germany']);
  assert.equal((await ids('Saint Helena, Ascension, and Tristan da Cunha')).length, 1);
  assert.equal((await tool('get_facts', { countries: 'japan', fields: 'people.population,government.capital' })).structuredContent.results[0].facts.length, 2);
  assert.match(await ids([42]), /"countries" must be a list/);
  assert.match(await ids({ a: 1 }), /"countries" must be a list/);
  assert.match(await ids('Atlantis'), /No country matches "Atlantis"/);
  assert.match(await ids(Array(21).fill('japan')), /at most 20 countries/);
  assert.match(await ids(null), /at least one country/);
  const c = await tool('get_country', { country: 'japan', categories: 'economy' });
  assert.ok(c.structuredContent.facts.economy.length > 1);
});

test('results say when rows were left out', { skip: !built && 'no dist/ build' }, async () => {
  const cases = [['search_countries', {}], ['rank_countries', { field: 'people.population' }], ['recent_changes', {}], ['get_advisory_alerts', {}], ['get_food_trade', { crop: 'wheat' }]];
  for (const [name, args] of cases) {
    const s = (await tool(name, { ...args, limit: 2 })).structuredContent;
    assert.equal(s.returned, 2, name);
    assert.ok(s.total > 2 && s.truncated === true && s.more.includes(`first 2 of ${s.total}`), name);
  }
  const all = (await tool('search_countries', { query: 'JPN' })).structuredContent;
  assert.deepEqual([all.total, all.returned, all.truncated, all.more], [1, 1, false, undefined]);
});
