# Security policy

The Diplomatica Factbook (https://diplomatica.io) is a static site with a read-only
JSON API and an MCP server. It stores no user accounts, passwords or payment data.

## Reporting a problem

Please email **hello@diplomatica.io** with "Security" in the subject. Include the URL,
what you found and how to reproduce it. Please do not open a public GitHub issue for a
security problem, and do not run load tests or automated scanners that send large
volumes of requests against the live site.

We aim to reply within 5 working days and will credit you in the fix if you wish.

## Scope

- diplomatica.io and www.diplomatica.io pages, `/v1/` API, `/mcp` server and embeds
- this repository and its GitHub Actions

Out of scope: reports that only list missing best-practice headers without a working
attack, findings in third-party services (Cloudflare, Google Analytics), and social
engineering.

See `docs/security.md` for how the site is hardened.
