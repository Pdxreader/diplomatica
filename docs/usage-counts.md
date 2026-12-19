# MCP and API usage counts

Added 2026-12-19 so we can answer "how many different agents use our data each day?".

## Two sources

1. **Named crawlers and AI assistants on pages and static files**: Cloudflare dashboard >
   diplomatica.io > AI Crawl Control > Security (per crawler) or Metrics (over time). A single
   day: add `?from=2026-12-17T08:00:00&to=2026-12-18T08:00:00` (UTC; 08:00 UTC is midnight PT).
   Free, nothing to set up. It only knows bots Cloudflare can name.
2. **Calls to the MCP server and live API functions** (`functions/`): counted by
   `src/lib/usage.js` into Workers Analytics Engine. This covers agents Cloudflare can't name,
   such as Claude Desktop, Cursor, n8n flows or scripts calling `/mcp`.

## How the counter works

- Every Pages Function is wrapped (`counted()`, or `recordUsage()` in `functions/mcp.js`).
  `tests/usage.test.mjs` fails if a new function isn't.
- One data point per request, written with `writeDataPoint()`, which is fire-and-forget:
  no await, no added latency, errors swallowed. Responses, headers and caching are unchanged.
- Without the `USAGE` binding (local dev, tests, preview builds) it does nothing.
- Fields: blob1 function, blob2 agent name (from user agent), blob3 MCP clientInfo
  name + version, blob4 MCP or HTTP method, blob5 MCP tool, blob6 first two path segments,
  blob7 country, blob8 status class, blob9 user agent (200 chars); doubles: 1, calls in
  the batch, status; index: agent name.
- Never stored: IP address, query string, tool arguments, request body. No cookies.
  The privacy page (`/privacy/`) describes this.
- Static files (`/v1/*.json`, pages, Markdown) don't run functions, so they stay free and
  uncounted here. Don't add a `functions/_middleware.js` to count them: it would make every
  request a billable function call and eat the 100,000/day free limit.

## Cost

Free. Workers Free plan includes 100,000 Analytics Engine data points written and 10,000
queries a day; we write at most one point per function call, and function calls are already
capped at 100,000/day. Data is kept for three months.

## Setup (once, in Cloudflare)

Workers & Pages > diplomatica > Settings > Bindings > Add > Analytics Engine:
variable name `USAGE`, dataset `diplomatica_usage`, Production environment. Takes effect on
the next deploy.

## Reading the counts

Create a Cloudflare API token with **Account Analytics: Read** (owner step), then:

    CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... node scripts/usage-report.mjs 14

It prints distinct agents and calls per day, plus top agents, MCP clients, tools and functions.
