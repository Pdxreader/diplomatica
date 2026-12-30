// Finds every link to the CIA World Factbook in a web page's HTML (or in plain text).
//
// Used by the page checker: on the server for /v1/cia-link/page and the MCP tool, which
// open the page themselves (src/api/cia-page-check.js), and in the browser when someone
// pastes a page's source into the link fixer. The HTML is untrusted, so this never builds
// a DOM from it, and every scan is a single pass (no regular expression that can
// backtrack across the page), so a hostile page can't make it slow.
//
// What counts:
//   - links and embeds (<a href>, <iframe src>...) and addresses written out in the text
//   - library proxy forms: login?url=https://www.cia.gov/..., www-cia-gov.ezproxy.x.edu/...
// Links that already go to an archived copy still work, so they are only counted, as are
// links to other cia.gov pages. Scripts, styles and HTML comments are skipped.

export const MAX_LINKS = 200;
const MAX_HITS = 5000;       // mentions of cia.gov looked at on one page
const REACH = 2100;          // longest address read around a mention
const HOST = /(?:cia|odci)[.-]gov/gi;
const FACTBOOK = /^\/(?:the-world-factbook(?:\/|$)|library\/publications\/(?:resources\/)?the-world-factbook(?:\/|$)|library\/publications\/download\/download-\d{4}|cia\/publications\/factbook(?:\/|$))/;
const ARCHIVE = /(?:^|\/\/|\.)(?:archive\.(?:org|today|ph|is|li|vn|fo|md)|webcitation\.org|webarchive\.[a-z.]+|perma\.cc)\/|^\/web\/\d+/i;

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const unescapeHtml = (s) => s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,6}));/gi, (all, d, h, n) => {
  if (n) return ENTITIES[n.toLowerCase()] ?? all;
  const c = d ? Number(d) : parseInt(h, 16);
  return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : all;
});
const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

// The parts of a page nobody sees: comments, scripts and styles, as [start, end) pairs.
function hiddenRanges(html) {
  const out = [];
  const open = /<!--|<(script|style)(?=[\s>/])/gi;
  for (let m; (m = open.exec(html));) {
    const close = m[1] ? new RegExp(`</${m[1]}`, 'gi') : /-->/g;
    close.lastIndex = m.index + m[0].length;
    const end = close.exec(html) ? close.lastIndex : html.length;
    out.push([m.index, end]);
    open.lastIndex = end;
  }
  return out;
}

// Link text as plain words, cut short, without the hidden note LibGuides adds to every link. It comes from the page, so callers show it as text only.
const plain = (html) => unescapeHtml(html.replace(/<[^<>]*>?/g, ' ')).replace(/[\s\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().replace(/ ?This link opens in a new window$/, '').slice(0, 120);

// The cia.gov address inside one address found on the page, or null. `raw` may be the link
// itself, a proxy login with the link as a parameter, or a proxy-rewritten host.
function ciaTarget(raw) {
  // login?url=https%3A%2F%2Fwww.cia.gov%2F... : the encoded parameter, up to the next one.
  const enc = raw.match(/https?%3a%2f%2f(?:www\.)?(?:cia|odci)\.gov[^&]*/i);
  const s = enc ? decode(enc[0]) : raw;
  const m = s.match(/(?:^|https?:\/\/|\/\/)(?:www[.-])?(cia|odci)[.-]gov((?:\.[a-z0-9.-]+)?)(?::\d+)?([/?#][^\s]*)?$/i);
  if (!m) return null;
  const rest = m[3] ?? '/';
  const path = decode(rest.replace(/[?#].*$/, '')).toLowerCase().replace(/\/{2,}/g, '/');
  // Another host that only contains the words (cia.gov.example.com) counts for Factbook
  // paths alone, which is how library proxies rewrite links.
  const factbook = FACTBOOK.test(path);
  if (m[2] && !factbook) return null;
  return { url: `https://www.${m[1].toLowerCase()}.gov${rest}`, factbook, key: `${path}${rest.slice(rest.replace(/[?#].*$/, '').length)}` };
}

export function findFactbookLinks(input) {
  const html = String(input ?? '');
  const links = new Map(), archived = new Set(), other = new Set();
  let hidden = null, h = 0, anchorEnd = 0, hits = 0, done = 0;
  HOST.lastIndex = 0;
  for (let m; (m = HOST.exec(html)) && hits < MAX_HITS;) {
    const at = m.index;
    if (at < done) continue;
    hits++;
    hidden ??= hiddenRanges(html);
    while (h < hidden.length && hidden[h][1] <= at) h++;
    if (h < hidden.length && hidden[h][0] <= at) { HOST.lastIndex = hidden[h][1]; continue; }

    // The whole address: out to the nearest quote, space, bracket or tag on each side.
    let a = at, b = at + m[0].length;
    while (a > 0 && at - a < REACH && !/[\s"'<>`()[\]{}\\]/.test(html[a - 1])) a--;
    while (b < html.length && b - at < REACH && !/[\s"'<>`()[\]{}\\]/.test(html[b])) b++;
    done = b;
    let raw = html.slice(a, b);

    // Inside a tag, or in the text?
    const before = html.slice(Math.max(0, a - 1500), a);
    const lt = before.lastIndexOf('<');
    const inTag = lt > before.lastIndexOf('>');
    let text = '', kind = 'text';
    if (inTag) {
      const tag = before.slice(lt + 1, lt + 20).match(/^[a-z][a-z0-9]*/i)?.[0].toLowerCase();
      let attr = before.slice(-60).match(/([a-z:-]+)\s*=\s*["']?\s*$/i)?.[1].toLowerCase();
      // Unquoted: <a href=https://...>
      const bare = raw.match(/^(href|src)=(?=.)/i);
      if (bare) { attr = bare[1].toLowerCase(); raw = raw.slice(bare[0].length); }
      if ((tag === 'a' || tag === 'area') && attr === 'href') {
        kind = 'link';
        const gt = html.indexOf('>', b);
        if (tag === 'a' && gt !== -1 && gt - b < REACH) {
          const inner = html.slice(gt + 1, gt + 2001);
          const end = inner.search(/<\/a[\s>]/i);
          if (end !== -1) { text = plain(inner.slice(0, end)); anchorEnd = gt + 1 + end; }
        }
      } else if (['iframe', 'embed', 'frame', 'object'].includes(tag) && (attr === 'src' || attr === 'data')) kind = 'embed';
      else continue; // titles, data attributes, <link>, <meta>, form fields
    } else if (at < anchorEnd) continue; // the address written out as its own link text

    raw = unescapeHtml(raw).trim();
    if (kind === 'text') { let n = raw.length; while (n && '.,;:!?*_'.includes(raw[n - 1])) n--; raw = raw.slice(0, n); }
    const t = ciaTarget(raw);
    if (!t) continue;
    if (ARCHIVE.test(raw)) { if (t.factbook) archived.add(t.key); continue; }
    if (!t.factbook) { if (kind !== 'text') other.add(t.key); continue; }
    const had = links.get(t.key);
    if (had) { had.times++; had.text ||= text; if (had.kind === 'text') had.kind = kind; continue; }
    links.set(t.key, { url: t.url, kind, text, times: 1, ...(raw.replace(/^https?:/i, '') !== t.url.replace(/^https:/, '') && !/^(?:https?:)?\/?\/?(?:www\.)?(?:cia|odci)\.gov(?:[/?#]|$)/i.test(raw) ? { on_page: raw.slice(0, 2000) } : {}) });
  }
  return { links: [...links.values()].slice(0, MAX_LINKS), total: links.size, archived: archived.size, other: other.size };
}
