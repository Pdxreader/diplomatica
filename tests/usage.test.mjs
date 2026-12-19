import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { agentName, pathKey, mcpSummary, recordUsage, counted } from '../src/lib/usage.js';
import { onRequest as mcp } from '../functions/mcp.js';
import { onRequest as workdays } from '../functions/v1/workdays/[[path]].js';

const fakeDataset = () => { const points = []; return { points, writeDataPoint: (p) => { points.push(p); } }; };
const req = (url, init = {}) => new Request(url, { headers: { 'user-agent': 'Claude-User (claude-code/2.1; +https://support.anthropic.com/)', 'cf-connecting-ip': '203.0.113.9', ...init.headers }, ...init });

test('agent names come from the user agent', () => {
  assert.equal(agentName('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)'), 'ChatGPT-User');
  assert.equal(agentName('python-httpx/0.27.0'), 'python-httpx');
  assert.equal(agentName('n8n'), 'n8n');
  assert.equal(agentName('Cursor/1.2 (darwin arm64)'), 'Cursor');
  assert.equal(agentName('Mozilla/5.0 (Macintosh) Firefox/130'), 'Browser');
  assert.equal(agentName('SomeNewAgent/0.1 (+https://example.com)'), 'SomeNewAgent');
  assert.equal(agentName(''), '(none)');
});

test('paths keep only the first two segments, never the query', () => {
  assert.equal(pathKey('https://diplomatica.io/v1/workdays/us/2027?from=2027-01-01&secret=x'), '/v1/workdays');
  assert.equal(pathKey('https://diplomatica.io/mcp'), '/mcp');
});

test('MCP summary reads method, tool and client, never arguments', () => {
  const s = mcpSummary({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_country', arguments: { country: 'Japan' } } });
  assert.deepEqual(s, { method: 'tools/call', tool: 'get_country', client: '', calls: 1 });
  const init = mcpSummary({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { clientInfo: { name: 'claude-ai', version: '0.1.0' } } });
  assert.equal(init.client, 'claude-ai 0.1.0');
  assert.equal(mcpSummary([{ method: 'tools/list' }, { method: 'tools/call', params: { name: 'rank_countries' } }]).tool, 'rank_countries');
  assert.equal(mcpSummary(null).calls, 0);
});

test('a data point holds no IP address or query string', () => {
  const USAGE = fakeDataset();
  recordUsage({ USAGE }, req('https://diplomatica.io/v1/workdays/us?token=abc'), new Response('ok'), { fn: 'workdays', method: 'GET' });
  assert.equal(USAGE.points.length, 1);
  const flat = JSON.stringify(USAGE.points[0]);
  assert.ok(!flat.includes('203.0.113.9') && !flat.includes('token=abc'));
  assert.equal(USAGE.points[0].blobs[1], 'Claude-User');
  assert.equal(USAGE.points[0].blobs[7], '2xx');
});

test('counting is a no-op without the binding and never throws', () => {
  assert.doesNotThrow(() => recordUsage({}, req('https://diplomatica.io/mcp'), new Response('ok')));
  assert.doesNotThrow(() => recordUsage(undefined, req('https://diplomatica.io/mcp'), new Response('ok')));
  const broken = { USAGE: { writeDataPoint() { throw new Error('quota'); } } };
  assert.doesNotThrow(() => recordUsage(broken, req('https://diplomatica.io/mcp'), new Response('ok')));
});

test('counted() returns the handler response untouched', async () => {
  const original = new Response('body', { status: 201, headers: { 'Cache-Control': 'public, max-age=60' } });
  const USAGE = fakeDataset();
  const res = await counted('x', () => original)({ request: req('https://diplomatica.io/v1/x'), env: { USAGE } });
  assert.equal(res, original);
  assert.equal(res.headers.get('set-cookie'), null);
  assert.equal(USAGE.points.length, 1);
});

test('the MCP function counts the tool name and still answers', async () => {
  const USAGE = fakeDataset();
  const env = { USAGE, ASSETS: { fetch: async () => new Response('{}', { status: 404 }) } };
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const res = await mcp({ request: req('https://diplomatica.io/mcp', { method: 'POST', body, headers: { 'content-type': 'application/json' } }), env });
  assert.equal(res.status, 200);
  assert.ok((await res.json()).result.tools.length > 5);
  assert.equal(USAGE.points[0].blobs[0], 'mcp');
  assert.equal(USAGE.points[0].blobs[3], 'tools/list');
});

test('API functions answer the same with or without the binding', async () => {
  const env = { ASSETS: { fetch: async () => new Response('{}', { status: 404 }) } };
  const a = await workdays({ request: req('https://diplomatica.io/v1/workdays/'), env });
  const b = await workdays({ request: req('https://diplomatica.io/v1/workdays/'), env: { ...env, USAGE: fakeDataset() } });
  assert.equal(a.status, b.status);
  assert.equal(await a.text(), await b.text());
});

test('every Pages Function is counted', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of walk('functions').filter((f) => f.endsWith('.js'))) {
    assert.match(fs.readFileSync(f, 'utf8'), /src\/lib\/usage\.js/, `${f} should use src/lib/usage.js`);
  }
});
