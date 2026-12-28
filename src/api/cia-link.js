// Dead CIA World Factbook links, resolved on the server:
//   GET /v1/cia-link?url={old cia.gov link}[&url=...][&lang=es]   JSON: the matching Diplomatica page,
//       an Internet Archive copy of the old page and a citation (up to 50 links per call)
//   GET /the-world-factbook/...  and  /library/publications/(resources/)the-world-factbook/...
//       301 to the matching page, so swapping "www.cia.gov" for "diplomatica.io" in an old
//       link works. Anything it can't place goes to the link fixer page with the link filled in.
// Reads the static /v1/cia-factbook-links.json from the same deployment. Runs as Cloudflare
// Pages Functions (functions/v1/cia-link.js, functions/the-world-factbook/, functions/library/)
// and on the Netlify standby.
import { resolveCiaLink, titleOf } from '../lib/cia-links.js';

const SITE = 'https://diplomatica.io';
export const FIXER_PATH = '/fix-cia-world-factbook-links/';
const LANGS = ['en', 'es', 'zh', 'ja', 'ko', 'ar', 'fr', 'pt', 'de'];
const BASE = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'x-content-type-options': 'nosniff' };
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 1), { status, headers: { ...BASE, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=86400', ...extra } });
const bad = (code, message, status = 400) => json({ error: { code, message } }, status, { 'cache-control': 'no-store' });

// One resolved link in the shape agents and scripts get.
export function linkResult(r, M) {
  if (!r.ok) {
    return { input: r.input, match: 'none', error: r.reason === 'not-cia' ? 'Not a cia.gov or odci.gov link.' : 'Not a URL.' };
  }
  const title = titleOf(r, {}, {}, M);
  const url = `${SITE}${r.path}`;
  return {
    input: r.input, match: r.match, kind: r.kind,
    place: r.place ? { id: r.place, name: M.places[r.place] } : null,
    field: r.field ? { key: r.field, label: M.fields[r.field]?.[0] ?? r.field } : null,
    ...(r.old_field ? { old_field_name: r.old_field } : {}),
    edition: r.edition, url, original: r.original, archive_url: r.archive,
    cite: `Central Intelligence Agency. ${title ? `${title}. ` : ''}The World Factbook (final edition), 2026. Diplomatica Factbook, ${url}`,
    note: r.edition === 'final'
      ? 'The Diplomatica page keeps the final edition’s values with their years and shows newer official figures first, each with its source.'
      : `The old link pointed to ${r.edition === 'earlier' ? 'an edition before 2021' : `the ${r.edition} edition`}. Figures changed between editions: to quote that edition, cite it and link archive_url; to use current figures, link url.`,
  };
}

export function createCiaLinks(loadJson) {
  return async function handle(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: BASE });
    if (request.method !== 'GET' && request.method !== 'HEAD') return bad('method_not_allowed', 'Use GET', 405);
    const url = new URL(request.url);
    let M;
    try { M = await loadJson('/v1/cia-factbook-links.json'); } catch (e) { return bad('server_error', String(e?.message ?? e), 500); }

    // The cia.gov path mirror: diplomatica.io/the-world-factbook/countries/france/ and friends.
    if (!url.pathname.startsWith('/v1/')) {
      const old = `https://www.cia.gov${url.pathname}${url.search}`;
      const r = resolveCiaLink(old, M);
      const to = r.ok && r.match !== 'none' ? r.path : `${FIXER_PATH}?url=${encodeURIComponent(old)}`;
      return new Response(null, { status: 301, headers: { location: to, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' } });
    }

    const lang = (url.searchParams.get('lang') ?? 'en').toLowerCase();
    if (!LANGS.includes(lang)) return bad('bad_lang', `lang must be one of ${LANGS.join(', ')}`);
    const inputs = url.searchParams.getAll('url').map((s) => s.trim()).filter(Boolean);
    if (!inputs.length) return bad('missing_url', `Pass an old CIA World Factbook link: ${SITE}/v1/cia-link?url=https://www.cia.gov/library/publications/the-world-factbook/geos/fr.html`);
    if (inputs.length > 50) return bad('too_many', 'Up to 50 url parameters per call.');
    if (inputs.some((s) => s.length > 2000)) return bad('too_long', 'Each url must be under 2000 characters.');
    const results = inputs.map((s) => linkResult(resolveCiaLink(s, M, { lang }), M));
    const body = {
      ...(results.length === 1 ? results[0] : { count: results.length, results }),
      source: 'Diplomatica Factbook. Old link shapes and field numbers: CIA World Factbook (public domain).',
      license: 'CC BY 4.0',
      docs: `${SITE}${FIXER_PATH}`,
    };
    return request.method === 'HEAD' ? new Response(null, { headers: { ...BASE, 'content-type': 'application/json; charset=utf-8' } }) : json(body);
  };
}
