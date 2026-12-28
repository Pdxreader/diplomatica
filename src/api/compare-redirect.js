// /compare/{a}-vs-{b}/ for pairs without their own page. Search engines found such URLs
// (Search Console "Not found (404)", Dec 2026) and got a 404, because only the 109 curated
// pairs are static pages; the 404 page's script redirected people but not crawlers.
// The Pages Function (functions/compare/[pair].js, functions/[lang]/compare/[pair].js) serves the
// static page when it exists, and otherwise answers 301: to the curated page in the other
// order when there is one, else to the comparison tool (/compare/?a=..&b=..).

const LANGS = new Set(['es', 'zh', 'ja', 'ko', 'ar', 'fr', 'pt', 'de']);
const PAIR = /^(\/[a-z]{2})?\/compare\/([a-z0-9]+(?:-[a-z0-9]+)*?)-vs-([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;

/** Parse a compare pair path: { lang: '' | '/es', a, b }, or null. */
export function parsePairPath(pathname) {
  const m = pathname.match(PAIR);
  if (!m || m[2] === m[3]) return null;
  const lang = m[1] ?? '';
  if (lang && !LANGS.has(lang.slice(1))) return null;
  return { lang, a: m[2], b: m[3] };
}

/**
 * Handle one request. fetchAsset(path) returns the static Response for a path.
 * Returns the static page, a 301 Response, or the original 404.
 */
export async function compareRedirect(request, fetchAsset) {
  const url = new URL(request.url);
  const res = await fetchAsset(url.pathname);
  if (res.status !== 404) return res;
  const p = parsePairPath(url.pathname);
  if (!p) return res;
  const reversed = `${p.lang}/compare/${p.b}-vs-${p.a}/`;
  const alt = await fetchAsset(reversed);
  // The pick-any-two tool is on the English page only.
  const target = alt.ok ? reversed : `/compare/?a=${p.a}&b=${p.b}`;
  return new Response(null, { status: 301, headers: { Location: new URL(target, url).href, 'Cache-Control': 'public, max-age=86400' } });
}
