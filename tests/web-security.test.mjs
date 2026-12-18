// Output-safety helpers (src/lib/safe-html.js), the MCP request limits and the
// security headers in public/_headers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sanitizeHtml, jsonForScript, safeHref } from '../src/lib/safe-html.js';
import { handleRequest } from '../src/mcp/server.js';

test('sanitizeHtml keeps the formatting tags fact text uses', () => {
  assert.equal(sanitizeHtml('<strong>Note:</strong> a<br>b <em>c</em>'), '<strong>Note:</strong> a<br>b <em>c</em>');
  assert.equal(sanitizeHtml('a<br/>b<BR />c'), 'a<br>b<br>c');
  assert.equal(sanitizeHtml('<a href="https://www.gov.uk/x?a=1&amp;b=2">UK</a>'), '<a href="https://www.gov.uk/x?a=1&amp;b=2" rel="external">UK</a>');
});

test('sanitizeHtml escapes anything that could run', () => {
  assert.equal(sanitizeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.equal(sanitizeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(sanitizeHtml('<strong onclick="x()">a</strong>'), '&lt;strong onclick="x()"&gt;a</strong>');
  assert.equal(sanitizeHtml('<a href="javascript:alert(1)">x</a>'), 'x');
  assert.equal(sanitizeHtml('<a href="https://ok.example" onclick="x()">x</a>'), '&lt;a href="https://ok.example" onclick="x()"&gt;x');
  assert.equal(sanitizeHtml('<a href="https://ok.example">open'), '<a href="https://ok.example" rel="external">open</a>');
  assert.equal(sanitizeHtml('less than <5% and >3'), 'less than &lt;5% and &gt;3');
  assert.equal(sanitizeHtml(null), '');
});

test('safeHref allows only web links and site paths', () => {
  assert.equal(safeHref('https://a.example/'), 'https://a.example/');
  assert.equal(safeHref('/country/japan/'), '/country/japan/');
  assert.equal(safeHref('//evil.example/'), null);
  assert.equal(safeHref(' JavaScript:alert(1)'), null);
  assert.equal(safeHref('data:text/html,x'), null);
});

test('jsonForScript cannot close a script element and parses back the same', () => {
  const v = { a: '</script><script>alert(1)</script>', b: 'x & y', c: '\u2028' };
  const s = jsonForScript(v);
  assert.ok(!/[<>&\u2028]/.test(s));
  assert.deepEqual(JSON.parse(s), v);
});

test('MCP server refuses huge bodies and huge batches', async () => {
  const load = async () => { throw new Error('not needed'); };
  const big = await handleRequest(new Request('https://diplomatica.io/mcp', { method: 'POST', body: 'x'.repeat(70 * 1024) }), load);
  assert.equal(big.status, 413);
  const calls = Array.from({ length: 21 }, (_, i) => ({ jsonrpc: '2.0', id: i, method: 'ping' }));
  const many = await handleRequest(new Request('https://diplomatica.io/mcp', { method: 'POST', body: JSON.stringify(calls) }), load);
  assert.equal(many.status, 400);
  assert.equal(many.headers.get('x-content-type-options'), 'nosniff');
});

test('_headers sets the security headers and lets only widgets be framed', () => {
  const h = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const all = h.split(/\n(?=\/)/).find((b) => b.startsWith('/*\n'));
  for (const name of ['Strict-Transport-Security', 'X-Frame-Options: DENY', 'Content-Security-Policy', 'Permissions-Policy', 'X-Content-Type-Options: nosniff', 'Referrer-Policy']) {
    assert.ok(all.includes(name), `/* is missing ${name}`);
  }
  assert.match(all, /object-src 'none'/);
  assert.match(all, /base-uri 'self'/);
  assert.ok(h.indexOf('/embed/*') > h.indexOf('/*\n'), 'the /embed/* rule must come after /* so "! X-Frame-Options" can remove it');
  assert.match(h, /\/embed\/\*\n {2}! X-Frame-Options/);
  for (const line of h.split('\n')) assert.ok(line.length <= 2000, 'Cloudflare limits _headers lines to 2,000 characters');
});
