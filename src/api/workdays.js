// Business-day math API: /v1/workdays/{country}/{check|next|add|between} and POST /v1/workdays/batch.
// Runs as a Cloudflare Pages Function (functions/v1/workdays/[[path]].js) and as a Netlify
// Function on the standby copy. It reads the static calendars from the same deployment
// (/v1/calendars/{id}.json), so it needs no database. Paid plans only (src/lib/plans.js):
// Builder or Business API key; the help document at /v1/workdays stays open.
import { authenticate, planHeaders, upgradeError, AUTH_HEADERS } from './keys.js';
import { trimCalendar, PRICING_URL } from '../lib/plans.js';
import { makeCalendar, dayInfo, nextWorkingDay, addWorkingDays, countWorkingDays, checkRequire, statusesBetween, parseWeekend, parseDate, CalendarError } from '../lib/workdays.js';

const SITE = 'https://diplomatica.io';
const OPS = ['check', 'next', 'previous', 'add', 'between'];
const MAX_BATCH = 1000;
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': AUTH_HEADERS, 'access-control-expose-headers': 'x-diplomatica-plan', 'x-content-type-options': 'nosniff' };

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 1), { status, headers: { ...HEADERS, ...extra } });
const err = (e) => {
  if (e instanceof CalendarError) return { status: e.status, body: { error: { code: e.code, message: e.message } } };
  return { status: 500, body: { error: { code: 'server_error', message: String(e?.message ?? e) } } };
};

export const HELP = {
  name: 'Diplomatica business-day API',
  docs: `${SITE}/business-day-api/`,
  access: `Builder or Business API key, sent as "Authorization: Bearer dpk_..." (or X-API-Key). Plans: ${PRICING_URL}. The free public holiday pages (${SITE}/holidays/) and the current year of each calendar stay open.`,
  calendars: `${SITE}/v1/calendars/{country}.json`,
  status: `${SITE}/v1/calendars/status.json`,
  endpoints: {
    check: `${SITE}/v1/workdays/{country}/check?date=2027-01-31`,
    next: `${SITE}/v1/workdays/{country}/next?date=2027-02-05`,
    previous: `${SITE}/v1/workdays/{country}/previous?date=2027-02-15`,
    add: `${SITE}/v1/workdays/{country}/add?date=2027-09-30&days=3`,
    between: `${SITE}/v1/workdays/{country}/between?start=2027-01-01&end=2027-12-31`,
    batch: `POST ${SITE}/v1/workdays/batch {"requests":[{"country":"china","op":"check","date":"2027-01-31"}]}`,
  },
  parameters: {
    country: 'Diplomatica id (china), ISO 3166 alpha-2 (CN) or alpha-3 (CHN)',
    weekend: 'Optional weekend override: day names such as "fri,sat", ISO numbers 1-7, or "none"',
    require: 'Optional: "confirmed" or "gazetted". Fails with 422 calendar_not_confirmed if a year in the range is still predicted.',
    inclusive: 'next/previous only: "true" returns the date itself when it is a working day',
  },
};

export function createWorkdays(loadJson, env, now = () => Date.now()) {
  const cache = new Map();
  const get = (p) => { if (!cache.has(p)) cache.set(p, loadJson(p)); return cache.get(p); };

  async function findCalendar(q) {
    const status = await get('/v1/calendars/status.json');
    const n = String(q ?? '').trim().toLowerCase();
    const hit = status.data.find((c) => c.id === n || c.iso2?.toLowerCase() === n || c.iso3?.toLowerCase() === n);
    if (!hit) throw new CalendarError('unknown_country', `No calendar for "${q}". See ${SITE}/v1/calendars/status.json for the places covered.`, 404);
    return get(`/v1/calendars/${hit.id}.json`);
  }

  // One operation. `p` holds the query parameters as strings (or numbers in a batch).
  async function run(country, op, p, planId) {
    if (!OPS.includes(op)) throw new CalendarError('unknown_op', `Unknown operation "${op}". Use one of: ${OPS.join(', ')}.`, 404);
    const raw = trimCalendar(await findCalendar(country), planId, now());
    const cal = makeCalendar(raw, { weekend: parseWeekend(p.weekend) });
    const out = { country: raw.entity.id, name: raw.entity.name, op };
    let a, b;
    if (op === 'between') {
      a = parseDate(p.start, 'start'); b = parseDate(p.end, 'end');
      checkRequire(cal, a, b, p.require);
      Object.assign(out, countWorkingDays(cal, a, b));
    } else {
      a = parseDate(p.date);
      if (op === 'check') { b = a; checkRequire(cal, a, b, p.require); Object.assign(out, dayInfo(cal, a)); }
      else if (op === 'add') {
        const days = Number(p.days);
        const r = addWorkingDays(cal, a, days);
        b = r.date; checkRequire(cal, a, b, p.require);
        Object.assign(out, { date: a, days, result: r.date, result_day: r.info, holidays_skipped: r.skipped });
      } else {
        const r = nextWorkingDay(cal, a, { inclusive: p.inclusive === true || p.inclusive === 'true', direction: op === 'previous' ? -1 : 1 });
        b = r.date; checkRequire(cal, a, b, p.require);
        Object.assign(out, { date: a, result: r.date, result_day: r.info, skipped: r.skipped });
      }
    }
    const years = statusesBetween(cal, a, b);
    out.calendar = {
      url: raw.url, weekend: [...cal.weekend].sort().map((d) => ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][d]),
      ...(p.weekend ? { weekend_override: true } : {}),
      status: years,
      sources: Object.keys(years).map((y) => raw.years.find((x) => x.year === +y)).filter(Boolean).map((y) => {
        const s = raw.sources[y.source_id];
        return { year: y.year, status: y.status, source: s?.name, publisher: s?.publisher, url: y.notice?.url ?? s?.url, license: s?.license?.name, license_url: s?.license?.url, ...(y.notice ? { notice: y.notice.number ?? y.notice.title } : {}) };
      }),
      as_of: raw.as_of,
    };
    out.cite = `${raw.entity.name} business-day calendar, Diplomatica Factbook (${SITE}/v1/calendars/${raw.entity.id}.json).`;
    return out;
  }

  return async function handle(request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
    const parts = url.pathname.replace(/^\/v1\/workdays\/?/, '').split('/').filter(Boolean);
    try {
      if (!parts.length) return json(HELP, 200, { 'cache-control': 'public, max-age=3600' });
      const auth = await authenticate(request, env, now());
      if (auth.error) return json({ error: auth.error }, auth.error.status, { 'cache-control': 'no-store' });
      if (!auth.plan.workdays) { const e = upgradeError(auth, 'Business-day math'); return json({ ...e.body, help: HELP.docs }, e.status, { ...planHeaders(auth), 'cache-control': 'no-store' }); }
      const H = planHeaders(auth);
      const planId = auth.plan.id;
      if (parts[0] === 'batch') {
        if (request.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'POST a JSON body {"requests": [...]}' } }, 405);
        let body;
        if (Number(request.headers.get('content-length') ?? 0) > 512 * 1024) return json({ error: { code: 'body_too_large', message: 'Request body over 512 KB' } }, 413);
        try { body = await request.json(); } catch { return json({ error: { code: 'bad_json', message: 'Body must be JSON' } }, 400); }
        const reqs = Array.isArray(body) ? body : body?.requests;
        if (!Array.isArray(reqs)) return json({ error: { code: 'bad_batch', message: 'Body must be {"requests": [...]}' } }, 400);
        if (reqs.length > MAX_BATCH) return json({ error: { code: 'batch_too_large', message: `At most ${MAX_BATCH} requests per batch` } }, 400);
        const results = [];
        for (const r of reqs) {
          try { results.push({ ok: true, ...(await run(r?.country, r?.op, r ?? {}, planId)) }); }
          catch (e) { const x = err(e); results.push({ ok: false, request: r, ...x.body }); }
        }
        return json({ count: results.length, results }, 200, H);
      }
      if (request.method !== 'GET') return json({ error: { code: 'method_not_allowed', message: 'Use GET' } }, 405);
      if (parts.length !== 2) return json({ error: { code: 'not_found', message: 'Use /v1/workdays/{country}/{check|next|previous|add|between}' }, help: HELP }, 404);
      const p = Object.fromEntries(url.searchParams);
      return json(await run(decodeURIComponent(parts[0]), parts[1], p, planId), 200, H);
    } catch (e) {
      const x = err(e);
      return json(x.body, x.status);
    }
  };
}
