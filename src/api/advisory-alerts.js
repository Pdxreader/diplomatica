// Travel advisory alert feeds for one country, or for all with filters:
//   GET /v1/advisories/alerts/{id}.xml   RSS 2.0      GET /v1/advisories/alerts/{id}.json  JSON Feed 1.1
//   GET /v1/advisories/alerts/all.xml    every country (same as /travel-advisories/alerts/feed.xml, but filterable)
//   ?levels=1 only level changes (raised, lowered, regional) · ?issuer=us,uk · ?lang=es (feed text and place names)
// Filters the static /v1/advisories/alerts.json from the same deployment, so a country feed
// costs no extra files. Runs as a Cloudflare Pages Function (functions/v1/advisories/alerts/)
// and on the Netlify standby.
import { renderAlertFeed } from '../lib/alert-feed.js';
import { alertLangs } from '../i18n/advisory-alerts.js';

const ISSUERS = ['us', 'uk', 'ca', 'jp', 'nl', 'nz', 'fr', 'tw'];
const BASE = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'cache-control': 'public, max-age=1800', 'x-content-type-options': 'nosniff' };
const bad = (code, message, status = 400) => new Response(JSON.stringify({ error: { code, message } }, null, 1), { status, headers: { ...BASE, 'content-type': 'application/json; charset=utf-8' } });

export function createAlertFeeds(loadJson) {
  return async function handle(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: BASE });
    if (request.method !== 'GET' && request.method !== 'HEAD') return bad('method_not_allowed', 'Use GET', 405);
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/v1\/advisories\/alerts\/([a-z0-9-]{1,60})\.(xml|json)$/i);
    if (!m) return bad('not_found', 'Use /v1/advisories/alerts/{country-id}.xml or .json, or /v1/advisories/alerts/all.xml', 404);
    const id = m[1].toLowerCase();
    const format = m[2].toLowerCase() === 'json' ? 'json' : 'rss';
    const lang = (url.searchParams.get('lang') ?? 'en').toLowerCase();
    if (!alertLangs().includes(lang)) return bad('bad_lang', `lang must be one of ${alertLangs().join(', ')}`);
    const issuers = url.searchParams.get('issuer')?.toLowerCase().split(',').filter(Boolean) ?? null;
    if (issuers?.some((i) => !ISSUERS.includes(i))) return bad('bad_issuer', `issuer must be one or more of ${ISSUERS.join(', ')}`);
    const levelsOnly = ['1', 'true', 'yes'].includes(url.searchParams.get('levels') ?? '');
    let all;
    try { all = await loadJson('/v1/advisories/alerts.json'); } catch (e) { return bad('server_error', String(e?.message ?? e), 500); }
    const place = id === 'all' ? null : id;
    if (place && !all.names[place]) return bad('unknown_country', `No travel advisories for "${id}". Ids are listed in https://diplomatica.io/v1/advisories.json`, 404);
    const alerts = all.data.filter((a) => (!place || a.entity_id === place) && (!issuers || issuers.includes(a.issuer)) && (!levelsOnly || a.kind !== 'updated'));
    const active = all.issuers.map((i) => i.id).filter((i) => !issuers || issuers.includes(i));
    const f = renderAlertFeed({ format, lang, alerts, names: all.names, place, issuers: active, self: `https://diplomatica.io${url.pathname}${url.search}` });
    return new Response(request.method === 'HEAD' ? null : f.body, { headers: { ...BASE, 'content-type': f.type } });
  };
}
