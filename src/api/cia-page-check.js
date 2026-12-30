// Checks one web page for dead CIA World Factbook links:
//   GET /v1/cia-link/page?url={page address}[&lang=es]
// Opens the page, finds every Factbook link on it (src/lib/cia-page-links.js) and resolves
// each to its Diplomatica page and archived copy. Also behind the MCP tool
// check_page_for_cia_links and the "check a whole page" box on /fix-cia-world-factbook-links/.
//
// This is the only code on the site that opens an address a visitor chose, so it is
// deliberately strict (docs/security.md, "Page checker"):
//   - http and https on their default ports, public DNS names only. IP addresses, local
//     names, logins in the address and our own site are refused.
//   - Every DNS answer must be a public address, and each redirect is checked the same way.
//   - One GET with no cookies or visitor headers, 8 seconds in all, HTML or text only,
//     and at most the first 2 MB is read.
//   - Only the Factbook links and their link text come back, never the page.
//   - Limits per visitor and per site checked. Nothing is stored except those counters,
//     which hold a one-way hash and last a minute.
import { resolveCiaLink, parseCiaUrl } from '../lib/cia-links.js';
import { findFactbookLinks, MAX_LINKS } from '../lib/cia-page-links.js';
import { linkResult } from './cia-link.js';

const SITE = 'https://diplomatica.io';
const DOCS = `${SITE}/fix-cia-world-factbook-links/`;
const LANGS = ['en', 'es', 'zh', 'ja', 'ko', 'ar', 'fr', 'pt', 'de'];
export const USER_AGENT = `DiplomaticaLinkChecker/1.0 (+${DOCS})`;
export const LIMITS = { bytes: 2 * 1024 * 1024, ms: 8000, redirects: 3, perVisitor: 10, perAgentServer: 30, perSite: 30 };

export class PageError extends Error {
  constructor(code, message, status = 422) { super(message); this.code = code; this.status = status; }
}

// ---- Which addresses may be opened ---------------------------------------------------

const PRIVATE_NAMES = /(?:^|\.)(?:localhost|local|localdomain|internal|intranet|private|corp|home|lan|test|invalid|example|onion|alt|arpa)$/;
const OWN = /(?:^|\.)(?:diplomatica\.io|diplomatica[a-z0-9-]*\.pages\.dev)$/;

export function pageUrl(input) {
  let s = String(input ?? '').trim().replace(/^[<"']+|[>"']+$/g, '');
  if (!s) throw new PageError('missing_url', `Pass the address of a web page: ${SITE}/v1/cia-link/page?url=https://guides.example.edu/countries`, 400);
  if (s.length > 2000) throw new PageError('too_long', 'The address must be under 2000 characters.', 400);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[^/:]+:\d+(?:\/|$)/.test(s)) s = `https://${s.replace(/^\/+/, '')}`;
  let u;
  try { u = new URL(s); } catch { throw new PageError('bad_url', 'Not a web address.', 400); }
  return allowed(u);
}

// The URL parser has already turned 127.1, 0x7f000001, 2130706433 and full-width digits
// into plain dotted form, so "the last label is letters" rules out every IPv4 spelling.
function allowed(u) {
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new PageError('bad_url', 'Only http and https pages can be checked.', 400);
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  const tld = host.split('.').pop();
  if (u.username || u.password || u.port || !host.includes('.') || !/^(?:[a-z]{2,}|xn--[a-z0-9-]+)$/.test(tld) || PRIVATE_NAMES.test(host) || OWN.test(host)) {
    throw new PageError('blocked_address', 'Only public web pages can be checked.', 400);
  }
  u.hash = '';
  return u;
}

const v4Public = (ip) => {
  const [a, b, c] = ip.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113));
};
// Public IPv6 is 2000::/3. Inside it, documentation, Teredo and 6to4 ranges are refused (the
// last two can carry a private IPv4 address).
const v6Public = (ip) => /^[23][0-9a-f]{3}:/i.test(ip) && !/^(?:2001:0?db8:|2001:0{0,4}:|2002:|3fff:)/i.test(ip);
export const isPublicIp = (ip) => (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip) ? v4Public(ip) : ip.includes(':') ? v6Public(ip) : false);

// Every address the name has, through Cloudflare's DNS over HTTPS.
async function lookup(host, { fetch, signal }) {
  const one = async (type) => {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, { headers: { accept: 'application/dns-json' }, signal });
    if (!res.ok) throw new Error(`dns ${res.status}`);
    const body = await res.json();
    return (body.Answer ?? []).filter((x) => x.type === 1 || x.type === 28).map((x) => String(x.data));
  };
  return (await Promise.all([one('A'), one('AAAA')])).flat();
}

// ---- Opening the page -----------------------------------------------------------------

async function readUpTo(res, max) {
  if (!res.body) return { bytes: new Uint8Array(), cut: false };
  const reader = res.body.getReader();
  const parts = [];
  let size = 0, cut = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const take = value.subarray(0, max - size);
    parts.push(take); size += take.length;
    if (take.length < value.length || size >= max) { cut = true; reader.cancel().catch(() => {}); break; }
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { bytes.set(p, at); at += p.length; }
  return { bytes, cut };
}

function decodeText(bytes, type) {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
  const charset = type.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1] ?? head.match(/<meta[^>]{0,200}charset\s*=\s*["']?([\w-]+)/i)?.[1] ?? 'utf-8';
  try { return new TextDecoder(charset).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}

export async function openPage(start, { fetch, limitSite = async () => {}, limits = LIMITS }) {
  const signal = AbortSignal.timeout(limits.ms);
  let u = start;
  const seen = new Set();
  try {
    for (let hop = 0; ; hop++) {
      const host = u.hostname.toLowerCase().replace(/\.$/, '');
      if (!seen.has(host)) {
        await limitSite(host);
        const ips = await lookup(host, { fetch, signal });
        if (!ips.length) throw new PageError('not_found', 'No website was found at that address.');
        if (!ips.every(isPublicIp)) throw new PageError('blocked_address', 'Only public web pages can be checked.', 400);
        seen.add(host);
      }
      const res = await fetch(u.href, { redirect: 'manual', signal, headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml,text/plain;q=0.8' } });
      const drop = () => res.body?.cancel().catch(() => {});
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        drop();
        if (hop >= limits.redirects) throw new PageError('too_many_redirects', 'The page redirects too many times.');
        let next;
        try { next = new URL(res.headers.get('location') ?? '', u); } catch { next = null; }
        if (!next || !res.headers.get('location')) throw new PageError('page_error', 'The page redirects to an address that does not work.');
        u = allowed(next);
        continue;
      }
      if (res.headers.get('cf-mitigated') === 'challenge' || res.headers.get('x-amzn-waf-action') || [401, 403, 405, 406, 429, 451].includes(res.status)) {
        drop();
        throw new PageError('refused', 'That site does not let our checker open the page. Paste the page source or its links instead.');
      }
      if (res.status === 404 || res.status === 410) { drop(); throw new PageError('not_found', `That page was not found (status ${res.status}).`); }
      if (!res.ok) { drop(); throw new PageError('page_error', `That site answered with an error (status ${res.status}).`); }
      const type = res.headers.get('content-type') ?? 'text/html';
      if (!/^\s*(?:text\/(?:html|plain|markdown)|application\/xhtml\+xml)\b/i.test(type)) { drop(); throw new PageError('not_html', 'That address is not a web page (PDFs and other files cannot be checked).'); }
      const { bytes, cut } = await readUpTo(res, limits.bytes);
      return { url: u.href, text: decodeText(bytes, type), cut };
    }
  } catch (e) {
    if (e instanceof PageError) throw e;
    if (signal.aborted) throw new PageError('too_slow', 'That site took too long to answer.');
    throw new PageError('page_error', 'That page could not be opened.');
  }
}

// ---- Limits ----------------------------------------------------------------------------

// Counts per minute, in this server's memory and in Cloudflare's local cache, which the
// other servers in the same data center share. Not exact, and not meant to be: it stops
// someone using the checker to hammer a site. A Cloudflare rate-limiting rule can sit on top.
const memory = { minute: 0, counts: new Map() };
export function createLimiter({ cache, now = Date.now, store = memory } = {}) {
  return async function count(kind, id, max) {
    const minute = Math.floor(now() / 60000);
    if (store.minute !== minute || store.counts.size > 5000) { store.minute = minute; store.counts.clear(); }
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${minute}:${kind}:${id}`)))].slice(0, 16).map((x) => x.toString(16).padStart(2, '0')).join('');
    let n = store.counts.get(hash) ?? 0;
    const key = `${SITE}/__limit/${hash}`;
    if (cache) { try { n = Math.max(n, Number(await (await cache.match(key))?.text()) || 0); } catch { /* memory only */ } }
    if (n >= max) return false;
    store.counts.set(hash, n + 1);
    if (cache) { try { await cache.put(key, new Response(String(n + 1), { headers: { 'cache-control': 'public, max-age=60' } })); } catch { /* memory only */ } }
    return true;
  };
}
// An IPv6 visitor has a whole /64 to pick addresses from, so that counts as one.
const visitor = (ip) => (ip?.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip || 'unknown');

// ---- The check ---------------------------------------------------------------------------

// check(address, { ip, lang, perMinute }) -> the report, or throws PageError.
export function createPageChecker({ loadJson, fetch = (...a) => globalThis.fetch(...a), cache = globalThis.caches?.default, limiter = createLimiter({ cache }) }) {
  return async function check(input, { ip, lang = 'en', perMinute = LIMITS.perVisitor } = {}) {
    const start = pageUrl(input);
    if (parseCiaUrl(start.href)?.cia) throw new PageError('cia_link', `That is a cia.gov link itself, not a page with links on it. Use ${SITE}/v1/cia-link?url= for a single link.`, 400);
    if (!(await limiter(perMinute === LIMITS.perVisitor ? 'visitor' : 'agent', visitor(ip), perMinute))) throw new PageError('rate_limited', 'Too many pages checked. Wait a minute and try again.', 429);
    const limitSite = async (host) => { if (!(await limiter('site', host, LIMITS.perSite))) throw new PageError('rate_limited', 'That site has been checked many times in the last minute. Wait a minute and try again.', 429); };
    const page = await openPage(start, { fetch, limitSite });
    const found = findFactbookLinks(page.text);
    const M = await loadJson('/v1/cia-factbook-links.json');
    return {
      page: page.url,
      dead_links: found.total,
      links: found.links.map((l) => ({ ...linkResult(resolveCiaLink(l.url, M, { lang }), M), link_text: l.text || null, times_on_page: l.times, ...(l.on_page ? { address_on_page: l.on_page } : {}) })),
      archived_links: found.archived,
      other_cia_links: found.other,
      ...(found.total > MAX_LINKS ? { links_note: `Showing the first ${MAX_LINKS} of ${found.total}.` } : {}),
      ...(page.cut ? { page_note: 'The page is over 2 MB, so only the first 2 MB was read.' } : {}),
      note: 'dead_links counts different cia.gov World Factbook links in the page’s own HTML. Links a page adds with JavaScript, and links behind a sign-in, are not seen. archived_links already go to an archived copy; other_cia_links are cia.gov pages outside the Factbook and were not tested. link_text is copied from the page.',
    };
  };
}

const BASE = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 1), { status, headers: { ...BASE, 'content-type': 'application/json; charset=utf-8', ...extra } });
const fail = (code, message, status) => json({ error: { code, message } }, status, status === 429 ? { 'retry-after': '60' } : {});

// HTTP handler. With no `check` (the standby host) it says so, and the page falls back to pasting links.
export function createCiaPageCheck(check) {
  return async function handle(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: BASE });
    if (request.method !== 'GET') return fail('method_not_allowed', 'Use GET', 405);
    // The checker never checks itself, however it was reached.
    if ((request.headers.get('user-agent') ?? '').startsWith('DiplomaticaLinkChecker/')) return fail('blocked_address', 'Only public web pages can be checked.', 403);
    if (!check) return fail('unavailable', 'The page checker is not available right now. Paste the links instead.', 503);
    const q = new URL(request.url).searchParams;
    const lang = (q.get('lang') ?? 'en').toLowerCase();
    if (!LANGS.includes(lang)) return fail('bad_lang', `lang must be one of ${LANGS.join(', ')}`, 400);
    try {
      const report = await check(q.get('url'), { ip: request.headers.get('cf-connecting-ip'), lang });
      return json({ ...report, source: 'Diplomatica Factbook. Old link shapes and field numbers: CIA World Factbook (public domain).', license: 'CC BY 4.0', docs: DOCS });
    } catch (e) {
      if (e instanceof PageError) return fail(e.code, e.message, e.status);
      return fail('server_error', 'The check did not finish. Try again shortly.', 500);
    }
  };
}
