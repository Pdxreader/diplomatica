// The plan gate for the static paid-data files. Cloudflare routes these paths to Pages
// Functions (public/_routes.json) so the full files are only served with a key:
//   /v1/calendars/{id}.json     free: current year only; Builder: last 5 years + future; Business: all
//   /v1/calendars/status.json   open (the coverage index)
//   /v1/advisories.json         free: latest US and UK advice only; paid: 5 governments + consensus
//   /v1/advisories/{id}.json    same, plus history on paid plans
//   /v1/advisories/changes.json paid only (Builder: last 12 months; Business: full archive)
// `loadJson` reads the full file from the deployment's static assets (env.ASSETS on
// Cloudflare, files on disk on the Netlify standby), which do not pass through this gate.
import { authenticate, planHeaders, upgradeError, AUTH_HEADERS } from './keys.js';
import { trimCalendar, trimAdvisoryPlace, trimAdvisoryIndex, trimChangeLog } from '../lib/plans.js';

const BASE = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': AUTH_HEADERS, 'access-control-expose-headers': 'x-diplomatica-plan', 'x-content-type-options': 'nosniff' };
const send = (body, status, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...BASE, 'cache-control': 'public, max-age=900', ...extra } });

export const GATED = [/^\/v1\/calendars\/[^/]+\.json$/, /^\/v1\/advisories\.json$/, /^\/v1\/advisories\/[^/]+\.json$/];
export const isGated = (path) => GATED.some((r) => r.test(path));

export function createGate(loadJson, env, now = () => Date.now()) {
  return async function handle(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: BASE });
    if (request.method !== 'GET' && request.method !== 'HEAD') return send({ error: { code: 'method_not_allowed', message: 'Use GET' } }, 405);
    const path = new URL(request.url).pathname;
    if (path === '/v1/calendars/status.json') return send(await loadJson(path), 200);
    const auth = await authenticate(request, env, now());
    if (auth.error) return send({ error: auth.error }, auth.error.status, { 'cache-control': 'no-store' });
    const H = planHeaders(auth);
    const plan = auth.plan.id;
    let full;
    try { full = await loadJson(path); } catch { return send({ error: { code: 'not_found', message: `${path} does not exist.` } }, 404, H); }
    if (/^\/v1\/calendars\//.test(path)) return send(trimCalendar(full, plan, now()), 200, H);
    if (path === '/v1/advisories.json') return send(trimAdvisoryIndex(full, plan), 200, H);
    if (path === '/v1/advisories/changes.json') {
      const out = trimChangeLog(full, plan, now());
      if (!out) { const e = upgradeError(auth, 'The structured advisory change log'); return send(e.body, e.status, { ...H, 'cache-control': 'no-store' }); }
      return send(out, 200, H);
    }
    return send(trimAdvisoryPlace(full, plan, now()), 200, H);
  };
}
