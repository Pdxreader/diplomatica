// The planned API plans (V1 matrix, Jed 2026-12-18, from Gemini's pricing), shown on the
// /pricing/ page as Coming Soon (Jed, 2026-12-28). Nothing is gated yet: every API and MCP
// tool stays free with no key until plans launch, and there is no sign-up or payment.
// The key-checking gate that would enforce these plans is kept in draft (PR #74 history,
// branch claude/project-thread-szd3us) for when they do.
//
// What stays open after launch, with no key and no cap: the core Factbook JSON, /v1/time.json,
// /v1/food, the MCP core tools, the Parquet and snapshot downloads, the World Monitor and
// advisory alert feeds, and every web page. Paid plans add the machine-readable extras below,
// commercial use rights for them and higher limits. Upstream credit (World Bank, Wikidata,
// the governments) is always kept: no plan removes it.

export const SITE = 'https://diplomatica.io';
export const PRICING_URL = `${SITE}/pricing/`;
export const CONTACT_EMAIL = 'hello@diplomatica.io';

// false = Coming Soon: no checkout, no sign-up, no keys, nothing gated.
export const PLANS_LAUNCHED = false;

export const PLANS = {
  free: { id: 'free', name: 'Free', price: { monthly: 0, yearly: 0, currency: 'USD' }, monthly_requests: null },
  builder: { id: 'builder', name: 'Builder', price: { monthly: 29, yearly: 290, currency: 'USD' }, monthly_requests: 50000 },
  business: { id: 'business', name: 'Business', price: { monthly: 99, yearly: 990, currency: 'USD' }, monthly_requests: 500000 },
};
