// Output safety helpers for text that ends up in pages as raw HTML.
//
// Fact text comes from outside sources (Factbook, Wikidata, government pages), and
// some of it is rendered with set:html so <strong>, <em>, <br> and source links show.
// sanitizeHtml() keeps exactly those tags and escapes everything else, so a bad edit
// upstream (for example a Wikidata label containing <script>) shows up as text and
// never runs. jsonForScript() makes JSON safe to put inside a <script> element.

const SIMPLE = /^<\/?(strong|em|b|i)\s*>$|^<br\s*\/?>$/i;
const LINK_OPEN = /^<a\s+href\s*=\s*(?:"([^"]*)"|'([^']*)')\s*>$/i;
const LINK_CLOSE = /^<\/a\s*>$/i;

const escText = (s) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => s.replace(/&(?!(?:amp|quot|lt|gt|#\d+|#x[0-9a-f]+);)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Only web links and site-relative paths; never javascript:, data: or vbscript: URLs.
export function safeHref(href) {
  const h = String(href ?? '').trim();
  if (/^https?:\/\//i.test(h)) return h;
  if (/^\/(?!\/)/.test(h) || h.startsWith('#')) return h;
  return null;
}

export function sanitizeHtml(html) {
  if (html == null) return '';
  let openLinks = 0;
  const out = String(html).replace(/<[^<>]*>?/g, (tag) => {
    if (SIMPLE.test(tag)) return tag.toLowerCase().replace(/\s+/g, '').replace('<br/>', '<br>');
    const m = tag.match(LINK_OPEN);
    if (m) {
      const href = safeHref((m[1] ?? m[2]).replace(/&amp;/g, '&'));
      if (href) { openLinks++; return `<a href="${escAttr(href)}" rel="external">`; }
      return '';
    }
    if (LINK_CLOSE.test(tag)) {
      if (openLinks > 0) { openLinks--; return '</a>'; }
      return '';
    }
    return escText(tag);
  });
  return out + '</a>'.repeat(openLinks);
}

// JSON for <script type="application/json"> and <script type="application/ld+json">.
// Escapes the characters that could end the script element or confuse an HTML parser;
// JSON.parse reads the \u escapes back to the same text.
export function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
