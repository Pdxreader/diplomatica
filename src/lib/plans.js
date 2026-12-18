// The API plans (V1 matrix, Jed 2026-12-18, from Gemini's pricing) and what each plan may
// read. One source of truth for the gate (src/api/gate.js), the business-day and advisory
// APIs, the MCP server and the /pricing/ page. Runs in Cloudflare Workers, Netlify and Node:
// no imports, no file access.
//
// What stays open for everyone, with no key and no cap: the core Factbook JSON (/v1/entities,
// /v1/fields, rankings, ...), /v1/time.json, /v1/food, the MCP core tools, the Parquet and
// snapshot downloads, the World Monitor feeds, and every web page (holiday and advisory
// pages included). Paid plans add the machine-readable extras below, commercial use rights
// for them and higher limits. Upstream credit (World Bank, Wikidata, the governments) is
// always kept: no plan removes it.

export const SITE = 'https://diplomatica.io';
export const PRICING_URL = `${SITE}/pricing/`;
export const CONTACT_EMAIL = 'hello@diplomatica.io';

// Stripe checkout stays off until Jed connects his Stripe account. Until then keys are
// issued by hand (scripts/issue-api-key.mjs) as free sandbox keys.
export const CHECKOUT_ENABLED = false;

export const ALL_ISSUERS = ['us', 'uk', 'ca', 'jp', 'nl'];
export const FREE_ISSUERS = ['us', 'uk'];

export const PLANS = {
  free: {
    id: 'free', name: 'Free', rank: 0,
    price: { monthly: 0, yearly: 0, currency: 'USD' },
    key: false, monthly_requests: null,
    holidays: { current_year_only: true, history_years: 0 },
    workdays: false,
    advisories: { issuers: FREE_ISSUERS, history: false },
    change_log: false,
    rights: 'standard',
    offline_caching: false, priority_support: false,
  },
  builder: {
    id: 'builder', name: 'Builder', rank: 1,
    price: { monthly: 29, yearly: 290, currency: 'USD' },
    key: true, monthly_requests: 50000,
    holidays: { current_year_only: false, history_years: 5 },
    workdays: true,
    advisories: { issuers: ALL_ISSUERS, history: true },
    change_log: { days: 365 },
    rights: 'commercial',
    offline_caching: false, priority_support: false,
  },
  business: {
    id: 'business', name: 'Business', rank: 2,
    price: { monthly: 99, yearly: 990, currency: 'USD' },
    key: true, monthly_requests: 500000,
    holidays: { current_year_only: false, history_years: null },
    workdays: true,
    advisories: { issuers: ALL_ISSUERS, history: true },
    change_log: { days: null },
    rights: 'commercial_offline',
    offline_caching: true, priority_support: true,
  },
};

export const planOf = (id) => PLANS[id] ?? PLANS.free;
export const atLeast = (plan, id) => planOf(plan.id ?? plan).rank >= PLANS[id].rank;

const utcYear = (now) => new Date(now).getUTCFullYear();
const isoDay = (now) => new Date(now).toISOString().slice(0, 10);

// Which calendar years a plan may read. Free: the current year. Builder: the last five years
// and every future year we have. Business: everything.
export function holidayYearAllowed(planId, year, now = Date.now()) {
  const p = planOf(planId);
  const cur = utcYear(now);
  if (p.holidays.current_year_only) return year === cur;
  if (p.holidays.history_years == null) return true;
  return year >= cur - p.holidays.history_years;
}

// The first date of the change log a plan may read (null = from the start).
export function changeLogSince(planId, now = Date.now()) {
  const p = planOf(planId);
  if (!p.change_log) return undefined;
  if (p.change_log.days == null) return null;
  return isoDay(new Date(now).getTime() - p.change_log.days * 86400000);
}

// A short note added to every gated answer so a reader (or agent) knows what it is seeing.
export function planNote(planId, extra) {
  const p = planOf(planId);
  return {
    id: p.id, name: p.name,
    ...(p.id === 'free' ? { limited: true, upgrade: PRICING_URL } : {}),
    ...(extra ? { note: extra } : {}),
    rights: p.id === 'free'
      ? 'Reuse under each source\'s license with attribution. See https://diplomatica.io/terms/.'
      : p.offline_caching
        ? 'Commercial use and offline caching of these answers. Credits required by upstream licenses (World Bank, Wikidata, the publishing governments) are kept.'
        : 'Commercial use of these answers. Credits required by upstream licenses (World Bank, Wikidata, the publishing governments) are kept.',
  };
}

// One place's calendar (/v1/calendars/{id}.json), cut to the years the plan may read.
export function trimCalendar(raw, planId, now = Date.now()) {
  const allowed = raw.years.filter((y) => holidayYearAllowed(planId, y.year, now)).map((y) => y.year);
  const all = raw.years.map((y) => y.year);
  const keep = new Set(allowed.map(String));
  const days = raw.days.filter((d) => keep.has(d.date.slice(0, 4)));
  const years = raw.years.filter((y) => keep.has(String(y.year)));
  const used = new Set(years.map((y) => y.source_id).concat(days.map((d) => d.source_id)));
  const sources = Object.fromEntries(Object.entries(raw.sources ?? {}).filter(([k]) => used.has(k)));
  const withheld = all.filter((y) => !allowed.includes(y));
  return {
    ...raw,
    coverage: allowed.length ? { from: `${Math.min(...allowed)}-01-01`, to: `${Math.max(...allowed)}-12-31` } : null,
    years, days, sources,
    superseded: (raw.superseded ?? []).filter((d) => keep.has(String(d.date ?? '').slice(0, 4))),
    plan: planNote(planId, withheld.length
      ? `Years ${withheld.join(', ')} need ${planOf(planId).id === 'free' ? 'a Builder or Business' : 'a Business'} key. Every year is also on the free public holiday pages, ${SITE}/holidays/${raw.entity.id}/{year}/.`
      : undefined),
  };
}

const freeAdvisory = (p, issuers) => {
  const { history, changes, consensus, ...rest } = p;
  return { ...rest, advisories: (p.advisories ?? []).filter((a) => issuers.includes(a.issuer)) };
};

// One place's advisories (/v1/advisories/{id}.json). Free: the latest US and UK advice only
// (no other governments, no cross-government consensus, no history).
export function trimAdvisoryPlace(p, planId, now = Date.now()) {
  const plan = planOf(planId);
  if (plan.advisories.history) {
    const since = changeLogSince(planId, now);
    if (!since) return { ...p, plan: planNote(planId) };
    return { ...p, history: (p.history ?? []).filter((h) => h.retrieved_at >= since), changes: (p.changes ?? []).filter((c) => c.date >= since), plan: planNote(planId, `History from ${since}. The full archive is on the Business plan.`) };
  }
  return {
    ...freeAdvisory(p, plan.advisories.issuers),
    ...(p.issuers ? { issuers: p.issuers.filter((i) => plan.advisories.issuers.includes(i.id)) } : {}),
    plan: planNote(planId, `Latest US and UK advice only. Canada, Japan, the Netherlands, the cross-government consensus and the history need a Builder or Business key (${PRICING_URL}). All five governments are on the free web page, ${SITE}/travel-advisories/.`),
  };
}

// The index of every place (/v1/advisories.json).
export function trimAdvisoryIndex(all, planId) {
  const plan = planOf(planId);
  if (plan.advisories.issuers.length === ALL_ISSUERS.length) return { ...all, plan: planNote(planId) };
  const keep = plan.advisories.issuers;
  return {
    ...all,
    issuers: (all.issuers ?? []).filter((i) => keep.includes(i.id)),
    data: all.data.map((p) => freeAdvisory(p, keep)),
    plan: planNote(planId, `Latest US and UK advice only. Canada, Japan, the Netherlands, the cross-government consensus, the change log and the history need a Builder or Business key (${PRICING_URL}).`),
  };
}

// The structured change log (/v1/advisories/changes.json), for paid plans.
export function trimChangeLog(all, planId, now = Date.now()) {
  const since = changeLogSince(planId, now);
  if (since === undefined) return null;
  if (since === null) return { ...all, plan: planNote(planId) };
  return { ...all, data: all.data.filter((c) => c.date >= since), plan: planNote(planId, `Changes from ${since}. The full archive is on the Business plan.`) };
}

// The highest normalised level among the advice a plan can see, for listings.
export const visibleLevel = (p) => Math.max(0, ...(p.advisories ?? []).map((a) => a.level ?? 0));
