// Travel advisory history API: GET /v1/advisories/history/{country}?issuer=&since=&until=
// and GET /v1/advisories/changes?since=&issuer=&country=&min_level=. Filters the static files
// /v1/advisories/{id}.json and /v1/advisories/changes.json from the same deployment.
// Runs as a Cloudflare Pages Function (functions/v1/advisories/) and on the Netlify standby.
// Paid plans only (src/lib/plans.js): Builder sees the last 12 months, Business the full archive.
import { authenticate, planHeaders, upgradeError, AUTH_HEADERS } from './keys.js';
import { changeLogSince } from '../lib/plans.js';
const SITE = 'https://diplomatica.io';
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': AUTH_HEADERS, 'access-control-expose-headers': 'x-diplomatica-plan', 'x-content-type-options': 'nosniff' };
const ISSUERS = ['us', 'uk', 'ca', 'jp', 'nl'];
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 1), { status, headers: { ...HEADERS, 'cache-control': 'no-store', ...extra } });
const bad = (code, message, status = 400) => json({ error: { code, message } }, status);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function createAdvisories(loadJson, env, now = () => Date.now()) {
  return async function handle(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
    if (request.method !== 'GET') return bad('method_not_allowed', 'Use GET', 405);
    const auth = await authenticate(request, env, now());
    if (auth.error) return json({ error: auth.error }, auth.error.status);
    if (!auth.plan.advisories.history) { const e = upgradeError(auth, 'Travel advisory history and the change log'); return json(e.body, e.status, planHeaders(auth)); }
    const H = planHeaders(auth);
    const floor = changeLogSince(auth.plan.id, now());
    const url = new URL(request.url);
    const q = Object.fromEntries(url.searchParams);
    if (q.api_key) delete q.api_key;
    if (floor && (!q.since || q.since < floor)) q.since = floor;
    for (const k of ['since', 'until']) if (q[k] && !DATE.test(q[k])) return bad('bad_date', `${k} must be YYYY-MM-DD`);
    const issuers = q.issuer ? q.issuer.toLowerCase().split(',') : null;
    if (issuers?.some((i) => !ISSUERS.includes(i))) return bad('bad_issuer', `issuer must be one or more of ${ISSUERS.join(', ')}`);
    const inRange = (d) => (!q.since || d >= q.since) && (!q.until || d <= q.until);
    try {
      if (url.pathname.startsWith('/v1/advisories/changes')) {
        const min = q.min_level ? Number(q.min_level) : null;
        if (min != null && !(min >= 1 && min <= 4)) return bad('bad_level', 'min_level must be 1-4');
        const all = await loadJson('/v1/advisories/changes.json');
        const country = q.country?.toLowerCase();
        const data = all.data.filter((c) => inRange(c.date) && (!issuers || issuers.includes(c.issuer)) && (!country || c.entity_id === country) && (min == null || c.after.level_norm >= min || c.before.level_norm >= min));
        return json({ url: `${SITE}${url.pathname}`, history_since: all.history_since, scale: all.scale, plan: auth.plan.id, ...(floor ? { window_since: floor } : {}), count: data.length, data: data.slice(0, 1000), truncated: data.length > 1000 }, 200, H);
      }
      const m = url.pathname.match(/^\/v1\/advisories\/history\/([a-z0-9-]+)\/?$/i);
      if (!m) return bad('not_found', 'Use /v1/advisories/history/{country} or /v1/advisories/changes', 404);
      const id = m[1].toLowerCase();
      let place;
      try { place = await loadJson(`/v1/advisories/${id}.json`); } catch { return bad('unknown_country', `No advisories for "${id}". Ids are listed in ${SITE}/v1/advisories.json`, 404); }
      const history = place.history.filter((s) => inRange(s.retrieved_at) && (!issuers || issuers.includes(s.issuer)));
      const changes = place.changes.filter((c) => inRange(c.date) && (!issuers || issuers.includes(c.issuer)));
      return json({ entity_id: place.entity_id, name: place.name, scale: place.scale, issuers: place.issuers, consensus: place.consensus, advisories: place.advisories, plan: auth.plan.id, ...(floor ? { window_since: floor } : {}), count: history.length, history, changes, cite: place.cite }, 200, H);
    } catch (e) {
      return bad('server_error', String(e?.message ?? e), 500);
    }
  };
}
