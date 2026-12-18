// API key check for the paid plans (src/lib/plans.js). Keys are read from the
// Authorization header ("Bearer dpk_..."), the X-API-Key header, or an api_key query
// parameter (for MCP clients that only take a URL). A request with no key is on the Free
// plan; a key that is unknown, expired or revoked is refused with 401 rather than quietly
// served as Free, so a broken integration is noticed.
//
// V1 has no usage counter: sandbox keys are not metered. Monthly allowances
// (50,000 / 500,000 requests) are counted once billing starts (V1.1).
import { KEYS } from './key-registry.js';
import { planOf, PRICING_URL, CONTACT_EMAIL } from '../lib/plans.js';

const KEY_RE = /^dpk_(live|test)_[A-Za-z0-9]{32}$/;

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function keyFrom(request) {
  const auth = request.headers.get('authorization') ?? '';
  const m = auth.match(/^Bearer\s+(\S+)$/i);
  if (m) return m[1];
  const x = request.headers.get('x-api-key');
  if (x) return x.trim();
  try { return new URL(request.url).searchParams.get('api_key') || null; } catch { return null; }
}

function registry(env) {
  let extra = [];
  const raw = env?.DIPLOMATICA_API_KEYS;
  if (raw) { try { extra = JSON.parse(raw); } catch { extra = []; } }
  return Array.isArray(extra) ? KEYS.concat(extra) : KEYS;
}

// { plan, key } on success (key is null on Free), or { error: { status, code, message } }.
export async function authenticate(request, env, now = Date.now()) {
  const key = keyFrom(request);
  if (!key) return { plan: planOf('free'), key: null };
  if (!KEY_RE.test(key)) return { error: { status: 401, code: 'invalid_api_key', message: `That API key is not in the right format (dpk_test_... or dpk_live_...). Plans and keys: ${PRICING_URL}` } };
  const hash = await sha256Hex(key);
  const entry = registry(env).find((k) => k.hash === hash);
  if (!entry || entry.revoked) return { error: { status: 401, code: 'invalid_api_key', message: `Unknown or revoked API key. Write to ${CONTACT_EMAIL} if you think this is a mistake.` } };
  const today = new Date(now).toISOString().slice(0, 10);
  if (entry.expires && today > entry.expires) return { error: { status: 401, code: 'expired_api_key', message: `This API key expired on ${entry.expires}. Write to ${CONTACT_EMAIL} to renew it.` } };
  const plan = planOf(entry.plan);
  if (plan.id === 'free') return { error: { status: 401, code: 'invalid_api_key', message: 'This API key has no plan.' } };
  return { plan, key: { id: entry.id, sandbox: !!entry.sandbox, expires: entry.expires ?? null } };
}

// Headers that say which plan answered. Keyed answers must not be shared by caches.
export function planHeaders(auth) {
  const h = { 'x-diplomatica-plan': auth.plan?.id ?? 'free', vary: 'Authorization, X-API-Key' };
  if (auth.key) { h['cache-control'] = 'private, max-age=300'; if (auth.key.sandbox) h['x-diplomatica-sandbox'] = 'true'; }
  return h;
}

// The error body when a feature needs a plan the caller does not have.
export function upgradeError(auth, feature, need = 'builder') {
  const has = auth.plan?.id ?? 'free';
  const status = auth.key ? 403 : 401;
  return {
    status,
    body: { error: {
      code: auth.key ? 'plan_upgrade_required' : 'api_key_required',
      message: `${feature} needs ${need === 'business' ? 'a Business' : 'a Builder or Business'} API key${auth.key ? ` (this key is on ${planOf(has).name})` : ''}. Send it as "Authorization: Bearer dpk_...". Plans: ${PRICING_URL}. Free sandbox keys for testing: ${CONTACT_EMAIL}.`,
      plan: has, required_plan: need, pricing: PRICING_URL,
    } },
  };
}

export const AUTH_HEADERS = 'content-type, authorization, x-api-key';
