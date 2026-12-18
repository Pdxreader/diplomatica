# Paid API plans (V1)

The V1 matrix (Jed, 2026-12-18, from Gemini's pricing) lives in `src/lib/plans.js`. The
`/pricing/` page, the plan gate, the business-day and advisory APIs and the MCP server
all read it, so a change there changes everything at once.

| | Free | Builder | Business |
|---|---|---|---|
| Price | $0 | $29/month or $290/year | $99/month or $990/year |
| Access | open, no key, no cap | key, 50,000 requests/month | key, 500,000 requests/month |
| Core Factbook JSON, `/v1/time.json`, `/v1/food`, MCP core tools, Parquet | yes | yes | yes |
| Holiday calendars (`/v1/calendars/{id}.json`, `get_holiday_calendar`) | current year | five years back + future | all years |
| Business-day math (`/v1/workdays/*`, 3 MCP tools) | no | yes | yes |
| Advisories (`/v1/advisories*.json`, `get_travel_advisories`) | US + UK latest | 5 governments, consensus, history | same |
| Change log (`/v1/advisories/changes*`, `/history/*`, `get_advisory_history`) | World Monitor RSS/JSON only | last 12 months | full archive |
| Rights | each source's licence, with attribution | commercial use of paid answers | + offline caching |

No plan removes upstream credit (World Bank CC BY, Wikidata, the governments). Web pages
(holiday calendars for every year, the five-government advisory page) stay free.

## How the gate works

- Keys: `Authorization: Bearer dpk_...`, `X-API-Key`, or `?api_key=` (for MCP clients that
  only take a URL). `src/api/keys.js` hashes the key (SHA-256) and looks it up in
  `src/api/key-registry.js`, plus any entries in the `DIPLOMATICA_API_KEYS` environment
  variable (a JSON array of the same shape). No key = Free. An unknown, revoked or expired
  key gets 401, never a silent downgrade.
- Static files: Cloudflare sends `/v1/calendars/*`, `/v1/advisories.json` and
  `/v1/advisories/*` to Pages Functions (`public/_routes.json`). `src/api/gate.js` reads the
  full file through `env.ASSETS` (which does not pass through Functions again) and trims
  it to the caller's plan. `status.json` stays open.
- Netlify standby: `netlify/functions/gate.mjs` does the same; functions read `dist/v1`
  from disk (`included_files` in `netlify.toml`), because the public URLs are gated.
- Every gated answer has an `x-diplomatica-plan` header and a `plan` block. Keyed answers
  are `cache-control: private` with `Vary: Authorization, X-API-Key`.
- These paths now count toward Cloudflare's free 100,000 function requests a day.

Tested locally with `npx wrangler pages dev dist` (copy `public/_routes.json` into
`dist/` first) and in `tests/plans.test.mjs`.

## Issuing and revoking keys (no Stripe yet)

```
node scripts/issue-api-key.mjs --plan business --label sandbox-12 --days 90   # prints the key once
node scripts/issue-api-key.mjs --revoke sandbox-12
```

Commit `src/api/key-registry.js` and deploy. Labels are neutral ids (the repo is public);
who holds which key is kept privately (project file `diplomatica/paid-api/sandbox-keys.md`).
For a key that can't wait for a deploy, add its entry to the `DIPLOMATICA_API_KEYS`
secret in Cloudflare Pages instead.

## Not built in V1

- Usage metering: the 50k/500k allowances are not counted yet (sandbox keys are free).
  Needs a counter (Workers KV writes are capped at 1,000/day on the free plan, so likely
  Durable Objects or Analytics Engine) before paid keys are sold.
- Stripe checkout (`CHECKOUT_ENABLED` is false): needs Jed's Stripe account.
- Webhooks and email alerts: V1.1, once Business seats cover a paid server.
- Billing, renewal and refund terms on `/terms/` before checkout opens.
