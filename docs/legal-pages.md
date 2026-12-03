# Standard site pages: notes for review

Added 2026-12-03. Pages: /about/, /contact/, /privacy/, /terms/, /methodology/,
/corrections/, /accessibility/, /image-credits/, /404, /.well-known/security.txt.

## Before relying on Privacy and Terms, have a lawyer check

These are templates written to match what the site actually does on 2026-12-03.
Open points for the lawyer:

1. **Operator's legal identity.** Pages say "run by Diplomatica". Add the legal
   name (person or company), and a postal address if required (GDPR Art. 13,
   some U.S. state laws).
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

- GA4 `G-56CD4602SP`, consent denied by default in EEA/UK/CH and when the
  browser sends Global Privacy Control; Google signals and ad personalization
  off (src/layouts/Base.astro).
- Cloudflare Web Analytics beacon is injected by Cloudflare (seen on the live
  site 2026-12-03). It is cookieless.
- No cookies of our own, no forms, no accounts, no third-party embeds; photos,
  flags and maps are self-hosted.
- Contact address is `CONTACT_EMAIL` in src/lib/seo.js (empty hides it).
  Bump `POLICY_DATE` there whenever policy wording changes.
