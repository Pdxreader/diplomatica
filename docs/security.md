# Website security

diplomatica.io is a static Astro site on Cloudflare Pages, plus a few small Pages
Functions (`/mcp`, `/v1/workdays/`, `/v1/advisories/history|changes`, `/v1/cia-link` and
`/v1/cia-link/page`). There is no
database, no login and no user data, so the main risks are (1) someone getting
script to run in our pages, (2) the site being framed or spoofed, (3) a function being
abused for load, and (4) the accounts and pipeline that publish the site.

## Security headers (`public/_headers`)

Applied to every static file on Cloudflare (not to Functions, which set their own):

| Header | Why |
|---|---|
| `Strict-Transport-Security: max-age=31536000` | Browsers only use HTTPS for a year after a visit. No `includeSubDomains`/`preload` yet: add them only once every subdomain is HTTPS-only, because preload is hard to undo. |
| `Content-Security-Policy` | Scripts, frames and data connections only from our own origin, Google Analytics and Cloudflare Web Analytics (`static.cloudflareinsights.com` script, `cloudflareinsights.com` beacon, which Cloudflare injects; without them the beacon is silently blocked, as it was from PR #71 to the privacy review of 2026-12-19); no plugins (`object-src 'none'`), no `<base>` hijacking, forms only post to us. Inline scripts are still allowed because pages use small inline scripts; moving to hashes would remove `'unsafe-inline'`. |
| `X-Frame-Options: DENY` | Pages cannot be framed (clickjacking). `/embed/*` removes it so widgets work on other sites. CSP `frame-ancestors` is deliberately not used: Cloudflare's `! Header` only removes headers set by earlier rules, so the widget rule can lift X-Frame-Options but could not cleanly swap a CSP. |
| `Cross-Origin-Opener-Policy: same-origin` | Other sites we open, or that open us, cannot reach this window. Lifted for `/embed/*`. |
| `Permissions-Policy` | Camera, microphone, location, payment, USB and similar browser features are off. |
| `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` | Standard. |

When a page needs a new outside host (a script, font, image or API), add it to the
CSP in `public/_headers` or the browser will block it. `tests/web-security.test.mjs`
checks the headers are present.

The Netlify standby (`docs/disaster-recovery.md`) reads the same file. Netlify does not
support `! Header`, so the standby deploy strips those lines and widgets cannot be framed there. That only matters
during a failover.

## Fact text and JSON in pages (`src/lib/safe-html.js`)

Fact text comes from outside sources (Factbook, Wikidata, government sites) and some
of it is rendered as HTML so bold, italics, line breaks and source links show.

- `sanitizeHtml()` keeps only `<strong> <em> <b> <i> <br>` and `<a href="https://…">`
  and escapes everything else. Use it for any `set:html` whose text comes from data.
  Text we write ourselves (i18n strings) does not need it.
- `jsonForScript()` must be used for JSON inside `<script type="application/json">` or
  JSON-LD. Plain `JSON.stringify` lets a value containing `</script>` end the element.

## Functions

- `/mcp`: body at most 64 KB, at most 20 calls per JSON-RPC batch, crop names checked
  before building a file path.
- `/v1/workdays/batch`: body at most 512 KB, at most 1,000 requests.
- `/v1/cia-link/page` and the MCP tool `check_page_for_cia_links`: see "Page checker" below.
- All set `X-Content-Type-Options: nosniff`. Apart from the page checker, they only read static files of the same
  deployment. They hold no secrets and write nothing.

### Page checker (`src/api/cia-page-check.js`)

The only code that opens an address a visitor chose. The risks are server-side request
forgery (reaching something private through our server), being used to hammer another
site, and hostile page content. Rules:

- http/https on default ports, public DNS names only: no IP addresses in any spelling, no
  local names, no logins in the address, not our own site.
- Every A and AAAA record (looked up over DNS-over-HTTPS) must be public, for the first
  address and for each of at most 3 redirects. A failed lookup refuses the page.
- One GET with no cookies or visitor headers, 8 seconds in all, HTML or plain text only, at
  most 2 MB read. It names itself `DiplomaticaLinkChecker/1.0` with a link to the tool.
- The page is never returned: only Factbook links, their link text (120 characters, shown
  as text) and counts. The scan is linear, so a crafted page can't stall it. CSV cells that
  could start a formula are escaped.
- Per minute: 10 pages per visitor (30 per address on MCP, where agents share addresses),
  30 per site checked, 2 per MCP request. Counted in memory and Cloudflare's local cache
  under a one-way hash that lasts a minute, so the limits are approximate. For a hard limit,
  include `/v1/cia-link/page` in the Cloudflare rate-limiting rule below.
- Off on the Netlify standby, which doesn't promise that private networks are unreachable.
- Between our DNS check and the fetch a name could change its answer (DNS rebinding).
  Cloudflare Functions have no route to private networks, so that gains nothing there. Don't
  move this code to a host where that isn't true.

## Pipeline

- Every workflow declares `permissions:`; read-only unless it commits data.
- `.github/dependabot.yml` opens one grouped update PR a month per ecosystem.
- `npm audit` should report 0 vulnerabilities. `package.json` `overrides` pins
  `css-what` to a fixed version until Astro's `svgo` dependency picks it up; remove the
  override once `npm ls css-what` shows 8.1+ without it.
- Reports go to hello@diplomatica.io (`SECURITY.md`, `/.well-known/security.txt`;
  renew its `Expires` date before 2027-12-31).

## Account settings (owner only, outside the repo)

These protect the site more than any code change, and need the owner's logins:

- Two-factor sign-in on GitHub, Cloudflare, Porkbun and Google.
- Porkbun: registrar transfer lock on; DNSSEC on in Cloudflare with the DS record added at Porkbun.
- GitHub: branch protection on `main` (require CI, no force-push), Dependabot alerts and
  security updates, secret scanning and push protection (free on public repos).
- Cloudflare: a rate-limiting rule for `/mcp`, `/v1/cia-link/page` and `/v1/workdays/*` (the Free plan
  includes one rule), Bot Fight Mode on.
