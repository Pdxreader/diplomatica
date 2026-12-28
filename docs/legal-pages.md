# Standard site pages: notes for review

Added 2026-12-03. Pages: /about/, /contact/, /privacy/, /terms/, /methodology/,
/corrections/, /accessibility/, /image-credits/, /404, /.well-known/security.txt.

## Before relying on Privacy and Terms, have a lawyer check

These are templates written to match what the site actually does on 2026-12-03.
Open points for the lawyer:

1. **Operator's legal identity.** Since 2026-12-19 the privacy page names the
   founder (FOUNDER/COMPANY in src/lib/seo.js) as controller. Add a postal
   address once the LLC exists (GDPR Art. 13 "contact details"; CAN-SPAM for
   outreach email). An EU/UK Art. 27 representative is not appointed: we rely on
   the "occasional, low-risk, not large scale" exemption since EEA/UK visitors
   get no cookies. Revisit if accounts, payments or EEA tracking start.
2. **Governing law and disputes** (Terms). Not included: pick a jurisdiction and
   decide on venue or arbitration.
3. **Liability cap** of US$100 (Terms) and the warranty disclaimer: check they
   are enforceable where users are.
4. **EEA analytics.** GA4 runs in consent mode "advanced": no cookies in the
   EEA/UK/CH, but cookieless pings are still sent, relying on legitimate
   interest. Some regulators expect consent even for this. Alternative: block
   GA entirely in those regions (Cloudflare Web Analytics still counts visits).
5. **Copyright complaints.** A formal DMCA safe harbor needs a designated agent
   registered with the U.S. Copyright Office (small fee).
6. **Paid plans.** Terms and Privacy will need updating before accounts or
   payments launch.

## Facts the privacy policy depends on (re-check if these change)

- GA4 `G-56CD4602SP`, consent denied by default in EEA/UK/CH (plus French
  overseas regions and Quebec, CA-QC, for Law 25), on every /teach/ page
  (classroom, COPPA), and when the browser sends Global Privacy Control; Google signals and ad personalization
  off (src/layouts/Base.astro).
- Cloudflare Web Analytics beacon is injected by Cloudflare (seen on the live
  site 2026-12-03). It is cookieless. Its hosts must stay in the CSP
  (`public/_headers`); PR #71's CSP blocked it until 2026-12-19.
- localStorage keys `theme` and `lang-choice` (user choices, no identifier).
- Email: Cloudflare Email Routing to Gmail. Netlify is the standby host.
- MCP/API usage counts in Workers Analytics Engine: user agent, MCP client
  name, tool, path, country, status; no IP or query; 3-month retention.
- No cookies of our own, no forms, no accounts, no third-party embeds; photos,
  flags and maps are self-hosted.
- Contact address is `CONTACT_EMAIL` in src/lib/seo.js (empty hides it).
  Bump `POLICY_DATE` there whenever policy wording changes.
