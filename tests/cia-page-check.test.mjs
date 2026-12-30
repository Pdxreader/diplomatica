// The page checker (/v1/cia-link/page, MCP check_page_for_cia_links): it finds the Factbook
// links people really have on their pages, and it can't be pointed at anything private,
// used to hammer a site, or stalled by a hostile page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ciaLinkMap } from '../src/lib/cia-link-map.js';
import { findFactbookLinks, MAX_LINKS } from '../src/lib/cia-page-links.js';
import { createPageChecker, createCiaPageCheck, createLimiter, pageUrl, isPublicIp, LIMITS, USER_AGENT } from '../src/api/cia-page-check.js';
import { handleRequest } from '../src/mcp/server.js';

const M = ciaLinkMap();
const N = 'https://www.cia.gov/the-world-factbook';
const urls = (html) => findFactbookLinks(html).links.map((l) => l.url);

test('finds links in the forms pages use', () => {
  const f = findFactbookLinks(`<p>See <A class=x HREF='http://cia.gov/library/publications/the-world-factbook/geos/fr.html'><b>France</b> &amp; more</A>,
    <a href="${N}/countries/peru/" title="${N}/x">${N}/countries/peru/</a> and <a href="${N}/countries/peru/">again</a>.
    Unquoted <a href=${N}/countries/chad/>Chad</a>. Cited: ${N}/field/population/.</p>`);
  assert.deepEqual(f.links.map((l) => [l.url.replace(/^https:\/\/www\.cia\.gov/, ''), l.kind, l.text, l.times]), [
    ['/library/publications/the-world-factbook/geos/fr.html', 'link', 'France & more', 1],
    ['/the-world-factbook/countries/peru/', 'link', `${N}/countries/peru/`, 2],
    ['/the-world-factbook/countries/chad/', 'link', 'Chad', 1],
    ['/the-world-factbook/field/population/', 'text', '', 1],
  ]);
});

test('LibGuides markup: the hidden "opens in a new window" note is dropped', () => {
  assert.equal(findFactbookLinks(`<a href="${N}/" target="_blank">CIA World Factbook<span class="sr-only"> This link opens in a new window</span></a>`).links[0].text, 'CIA World Factbook');
});

test('finds links behind library proxies', () => {
  assert.deepEqual(urls(`<a href="https://login.ezproxy.x.edu/login?url=https%3A%2F%2Fwww.cia.gov%2Fthe-world-factbook%2Fcountries%2Firan%2F&amp;x=1">a</a>
    <a href="https://login.x.edu/login?url=${N}/countries/iraq/">b</a><a href="https://www-cia-gov.ezproxy.x.edu/the-world-factbook/countries/mali/">c</a><a href="https://www.cia.gov.proxy.x.edu/the-world-factbook/countries/oman/">d</a>`),
  ['iran', 'iraq', 'mali', 'oman'].map((c) => `${N}/countries/${c}/`));
});

test('archived links, other cia.gov pages and hidden text are not listed as dead', () => {
  const f = findFactbookLinks(`<a href="https://web.archive.org/web/2020/${N}/countries/peru/">a</a><a href="https://www.cia.gov/careers/">b</a>
    <!-- <a href="${N}/countries/iran/">c</a> --><script>var u="${N}/countries/iraq/"</script><style>/* ${N}/ */</style><meta content="${N}/countries/mali/"><a href="https://notcia.gov/the-world-factbook/">d</a>`);
  assert.deepEqual([f.total, f.archived, f.other], [0, 1, 1]);
});

test('link text is plain, short text', () => {
  const [l] = findFactbookLinks(`<a href="${N}/">&lt;img src=x onerror=alert(1)&gt;\u202e${'x'.repeat(300)}</a>`).links;
  assert.ok(l.text.startsWith('<img src=x') && l.text.length <= 120 && !l.text.includes('\u202e')); // shown with textContent only
});

test('a hostile 2 MB page is scanned quickly and the list is capped', () => {
  for (const s of ['<script', '<!--', '<a href="//cia.gov/', 'cia.gov', `<a href="cia.gov${'.'.repeat(2000)}x">`, `<a ${'a'.repeat(1400)}cia.gov `, '<a href="//cia.gov/the-world-factbook/">']) {
    const t = performance.now();
    findFactbookLinks(s.repeat(Math.ceil(LIMITS.bytes / s.length)));
    assert.ok(performance.now() - t < 3000, s.slice(0, 20));
  }
  const many = findFactbookLinks(Array.from({ length: 300 }, (_, i) => `<a href="${N}/countries/x${i}/">x</a>`).join(''));
  assert.deepEqual([many.links.length, many.total], [MAX_LINKS, 300]);
});

test('only public web addresses are accepted', () => {
  for (const u of ['http://127.0.0.1/', 'http://127.1', 'http://2130706433/', 'http://0x7f.1/', 'http://0177.0.0.1/', 'http://１２７.0.0.1/', 'http://[::1]/', 'http://[::ffff:169.254.169.254]/', 'http://169.254.169.254/latest/meta-data/', 'http://localhost/', 'localhost:3000/x', 'http://intranet/', 'http://db.internal/', 'http://printer.local/', 'http://localhost./', 'https://user:pass@guides.example.edu/', 'https://guides.example.edu:8443/', 'guides.example.edu:22/', 'https://diplomatica.io/', 'https://www.diplomatica.io./', 'https://70800427.diplomatica-b8o.pages.dev/', 'file:///etc/passwd', 'ftp://guides.example.edu/', 'javascript:alert(1)', 'data:text/html,x', '', `https://a.edu/${'x'.repeat(2000)}`]) {
    assert.throws(() => pageUrl(u), (e) => e.status === 400, u);
  }
  assert.equal(pageUrl(' guides.example.edu/countries#top ').href, 'https://guides.example.edu/countries');
});

test('private, reserved and tunnel IP ranges are not public', () => {
  for (const ip of ['0.0.0.0', '10.1.2.3', '100.64.0.1', '127.0.0.1', '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.168.1.1', '192.0.2.1', '198.18.0.1', '203.0.113.9', '224.0.0.1', '255.255.255.255', '::1', '::', 'fe80::1', 'fd00::1', 'fc00::1', '::ffff:10.0.0.1', '64:ff9b::a00:1', '2001:db8::1', '2001::1', '2002:a00:1::', 'ff02::1', 'x']) assert.equal(isPublicIp(ip), false, ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '100.128.0.1', '2606:4700::1111', '2a00:1450:4001:81b::200e']) assert.equal(isPublicIp(ip), true, ip);
});

// A pretend internet: DNS answers and pages by address. Records every page request.
function web({ dns = {}, pages = {} }) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    if (u.hostname === 'cloudflare-dns.com') {
      const ips = dns[u.searchParams.get('name')] ?? ['93.184.216.34'];
      const v6 = u.searchParams.get('type') === 'AAAA';
      return Response.json({ Answer: ips.filter((ip) => ip.includes(':') === v6).map((data) => ({ type: v6 ? 28 : 1, data })) });
    }
    calls.push([url, init]);
    const p = pages[url];
    if (typeof p === 'function') return p(init);
    return p ?? new Response('', { status: 404 });
  };
  return { fetch, calls };
}
const html = (s, headers = {}) => new Response(s, { headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });
const go = (to) => new Response(null, { status: 302, headers: { location: to } });
const checker = (w, o = {}) => createPageChecker({ loadJson: async () => M, fetch: w.fetch, cache: undefined, limiter: createLimiter({ store: { minute: 0, counts: new Map() } }), ...o });
const code = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code; } };
const G = 'https://guides.example.edu/c';

test('reports each dead link with its replacement, and sends nothing about the visitor', async () => {
  const w = web({ pages: { 'https://go.example.edu/': go(G), [G]: html(`<a href="${N}/countries/peru/">Peru</a>`) } });
  const r = await checker(w)('go.example.edu', { lang: 'es' });
  assert.equal(r.page, G);
  assert.equal(r.dead_links, 1);
  assert.equal(r.links[0].url, 'https://diplomatica.io/es/country/peru/');
  assert.equal(r.links[0].link_text, 'Peru');
  assert.match(r.links[0].archive_url, /^https:\/\/web\.archive\.org\/web\/2026\/https:\/\/www\.cia\.gov/);
  assert.deepEqual(Object.keys(w.calls[0][1].headers).sort(), ['accept', 'user-agent']);
  assert.equal(w.calls[0][1].redirect, 'manual');
});

test('refuses private addresses by DNS and after a redirect, without requesting them', async () => {
  const w = web({
    dns: { 'rebind.example.edu': ['93.184.216.34', '10.0.0.5'], 'six.example.edu': ['fd00::1'], 'none.example.edu': [] },
    pages: { 'https://a.example.edu/': go('http://169.254.169.254/latest/meta-data/'), 'https://b.example.edu/': go('https://rebind.example.edu/'), 'https://c.example.edu/': go('file:///etc/passwd'), 'https://d.example.edu/': go('https://diplomatica.io/v1/cia-link/page?url=x'), 'https://loop.example.edu/': () => go('https://loop.example.edu/') },
  });
  const c = checker(w);
  assert.equal(await code(c('rebind.example.edu')), 'blocked_address');
  assert.equal(await code(c('six.example.edu')), 'blocked_address');
  assert.equal(await code(c('none.example.edu')), 'not_found');
  assert.equal(w.calls.length, 0);
  assert.equal(await code(c('a.example.edu')), 'blocked_address');
  assert.equal(await code(c('b.example.edu')), 'blocked_address');
  assert.equal(await code(c('c.example.edu')), 'bad_url');
  assert.equal(await code(c('d.example.edu')), 'blocked_address');
  assert.equal(await code(c('loop.example.edu')), 'too_many_redirects');
  assert.ok(w.calls.every(([u]) => /^https:\/\/(?:a|b|c|d|loop)\.example\.edu\//.test(u)));
  // DNS down: refuse rather than guess.
  assert.equal(await code(checker({ fetch: async () => new Response('', { status: 500 }) })('x.example.edu')), 'page_error');
});

test('size, time and file type limits', async () => {
  let sent = 0;
  const endless = () => new Response(new ReadableStream({ pull(c) { sent += 65536; c.enqueue(new Uint8Array(65536).fill(97)); } }), { headers: { 'content-type': 'text/html' } });
  const w = web({ pages: {
    'https://big.example.edu/': endless, 'https://pdf.example.edu/': new Response('%PDF', { headers: { 'content-type': 'application/pdf' } }),
    'https://bot.example.edu/': new Response('', { status: 403 }), 'https://slow.example.edu/': ({ signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))),
  } });
  const r = await checker(w)('big.example.edu');
  assert.ok(r.page_note && sent <= LIMITS.bytes + 5 * 65536, String(sent));
  assert.equal(await code(checker(w)('pdf.example.edu')), 'not_html');
  assert.equal(await code(checker(w)('bot.example.edu')), 'refused');
  const { openPage } = await import('../src/api/cia-page-check.js');
  const awake = setTimeout(() => {}, 5000); // the timeout signal alone doesn't keep Node running
  assert.equal(await code(openPage(new URL('https://slow.example.edu/'), { fetch: w.fetch, limits: { ...LIMITS, ms: 50 } })), 'too_slow');
  clearTimeout(awake);
});

test('limits per visitor and per site, shared through the cache', async () => {
  const w = web({ pages: { [G]: () => html('x') } });
  const c = checker(w);
  for (let i = 0; i < LIMITS.perVisitor; i++) await c(G, { ip: '2001:db8:1:2::' + i });
  assert.equal(await code(c(G, { ip: '2001:db8:1:2:ffff::9' })), 'rate_limited'); // same /64
  assert.equal(await code(c(G, { ip: '198.51.100.1' })), 'ok');
  for (let i = 0; i < 40; i++) await code(c(G, { ip: `198.51.100.${i + 2}` }));
  assert.equal(await code(c(G, { ip: '198.51.100.99' })), 'rate_limited');
  assert.equal(w.calls.length, LIMITS.perSite);

  const kv = new Map();
  const cache = { match: async (k) => kv.get(k)?.clone(), put: async (k, v) => { kv.set(k, v); } };
  const fresh = () => createLimiter({ cache, store: { minute: 0, counts: new Map() } });
  assert.equal(await fresh()('visitor', '198.51.100.7', 1), true);
  assert.equal(await fresh()('visitor', '198.51.100.7', 1), false); // another server, same cache
  assert.ok(![...kv.keys()].some((k) => k.includes('198.51.100.7')), 'no IP address in the cache key');
});

test('HTTP: JSON, clear errors, no caching, no self-calls, off on the standby', async () => {
  const w = web({ pages: { [G]: () => html(`<a href="${N}/countries/peru/">Peru</a>`) } });
  const h = createCiaPageCheck(checker(w));
  const get = (q, init) => h(new Request(`https://diplomatica.io/v1/cia-link/page${q}`, init));
  const ok = await get(`?url=${encodeURIComponent(G)}`);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  assert.equal((await ok.json()).dead_links, 1);
  for (const [q, s, c] of [['', 400, 'missing_url'], ['?url=http://127.0.0.1/', 400, 'blocked_address'], [`?url=${encodeURIComponent(`${N}/`)}`, 400, 'cia_link'], [`?url=${G}&lang=xx`, 400, 'bad_lang'], ['?url=https://gone.example.edu/', 422, 'not_found']]) {
    const r = await get(q);
    assert.deepEqual([r.status, (await r.json()).error.code], [s, c], q);
  }
  assert.equal((await get(`?url=${G}`, { method: 'POST' })).status, 405);
  assert.equal((await get(`?url=${G}`, { headers: { 'user-agent': USER_AGENT } })).status, 403);
  assert.equal((await createCiaPageCheck(null)(new Request('https://x.netlify.app/v1/cia-link/page?url=a.edu'))).status, 503);
});

test('MCP: check_page_for_cia_links works, reports errors plainly and is capped per request', async () => {
  const w = web({ pages: { [G]: () => html(`<a href="${N}/countries/peru/">Peru</a>`) } });
  const call = (id, page_url) => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'check_page_for_cia_links', arguments: { page_url } } });
  const post = async (body, options) => (await handleRequest(new Request('https://diplomatica.io/mcp', { method: 'POST', body: JSON.stringify(body) }), async () => M, undefined, options)).json();
  const options = { checkPage: checker(w) };
  assert.equal((await post(call(1, G), options)).result.structuredContent.dead_links, 1);
  const bad = (await post(call(1, 'http://localhost/'), options)).result;
  assert.ok(bad.isError && /public web pages/.test(bad.content[0].text));
  const batch = await post([call(1, G), call(2, G), call(3, G)], options);
  assert.equal(batch.filter((r) => r.result.isError).length, 1);
  assert.equal((await post(call(1, G))).result.isError, true);
  assert.equal((await post(call(1, { a: 1 }), options)).result.isError, true);
});
