# Disaster recovery: backups and switching hosts

diplomatica.io is a static site. Everything on it is rebuilt from this repo with
`npm ci && npm run build` (about 20 seconds, ~4,800 files in `dist/`). So recovery
means having copies of the repo and the built site somewhere other than GitHub and
Cloudflare, plus a second host that is already set up.

## What is backed up, and where

| What | Where | How often | Kept | Workflow |
|---|---|---|---|---|
| Every branch and tag of this repo | GitLab mirror (private project) | Nightly, 10:23 UTC | Forever (branches deleted on GitHub stay) | `backup-nightly.yml` (mirror) |
| Built site as a zip (`site/diplomatica-site-YYYY-MM-DD.zip`, ~165 MB) | Backblaze B2 bucket | Nightly | 30 days | `backup-nightly.yml` (archive) |
| Whole repo as a git bundle (`repo/diplomatica-YYYY-MM-DD.bundle`, ~135 MB) | Backblaze B2 bucket | Sundays | 30 days | `backup-nightly.yml` (archive) |
| Cloudflare DNS zone export (`dns/diplomatica.io-YYYY-MM-DD.zone`) | Backblaze B2 bucket | Nightly | 30 days | `backup-nightly.yml` (archive) |
| Ready-to-serve copy of the site, including the `/mcp` server | Netlify (Free), at `<name>.netlify.app` | Mondays, and by hand | Latest | `standby-deploy.yml` |
| Proof that the above restore | GitHub Actions | 1st of each month, 16:07 UTC | n/a | `restore-test.yml` |

Each workflow skips with a note until its secrets are set, so nothing fails before setup.

**Why these choices.** GitLab's free tier allows private projects. B2 gives the first
10 GB free and then $6.95/TB a month; 30 days of copies is about 9 GB, so expect
$0 to $0.10 a month. Netlify reads the same `_redirects` and `_headers` files as
Cloudflare Pages, so the site works there unchanged; `netlify/functions/mcp.mjs`
is the Netlify twin of `functions/mcp.js`, and `workdays.mjs` and `advisories.mjs`
are the twins of `functions/v1/workdays/` and `functions/v1/advisories/`, and `gate.mjs` is the paid-plan gate on `/v1/calendars/*` and `/v1/advisories*` (the functions read `dist/v1` from disk through `included_files`; see `docs/paid-api.md`). The standby gate has not been exercised on a real Netlify deploy yet: check a free and a keyed request after the next standby deploy. Netlify Free gives 300 credits a month:
a production deploy costs 15, so weekly deploys use about 60, and traffic costs
20 credits per GB. That is fine for a standby, but during a long failover with real
traffic, upgrade Netlify (Personal plan) or move to another host. When Free credits
run out Netlify pauses the site.

**Protection against a compromised account.** The B2 bucket has Object Lock on with
30-day default retention, so no key (not even one stolen from GitHub) can delete or
overwrite a backup for 30 days. The GitLab mirror protects `main` against force
pushes, so a rewritten history on GitHub is refused and the nightly job fails.
None of the backup accounts log in with GitHub or Google sign-in, so losing one
account doesn't lose the others.

## One-time setup (Jed)

1. **GitLab** (free). Create an account at gitlab.com with its own password and 2FA.
   New project > Create blank project, name `diplomatica`, **Private**, *untick*
   "Initialize repository with a README". Then:
   - Settings > Repository > Protected branches: `main` is protected after the first
     push; leave "Allowed to force push" **off**.
   - Your avatar > Edit profile > Access tokens > Add new token: name
     `github-backup`, scope `write_repository`, expiry one year (GitLab's maximum).
     Put a calendar reminder to renew it.
   - GitHub repo secrets: `GITLAB_MIRROR_URL` = `https://gitlab.com/<you>/diplomatica.git`,
     `GITLAB_TOKEN` = the token.
2. **Backblaze B2** (free up to 10 GB, card needed only past that). Sign up at
   backblaze.com with 2FA. Buckets > Create a bucket: name e.g. `diplomatica-backups-<random>`,
   **Private**, **Object Lock: Enable**. Then on the bucket:
   - Object Lock > Default retention: **Governance**, **30 days**.
   - Lifecycle Settings > Use custom lifecycle rules: file name prefix blank,
     days from uploading to hiding **31**, days from hiding to deleting **1**.
   - Application Keys > Add a New Application Key: name `github-backup`, only this
     bucket, Read and Write. Secrets: `B2_APPLICATION_KEY_ID` (keyID),
     `B2_APPLICATION_KEY` (applicationKey), `B2_BUCKET` (bucket name).
3. **Cloudflare DNS export token.** My Profile > API Tokens > Create Token > Custom:
   permissions **Zone / Zone / Read** and **Zone / DNS / Read**, zone resources
   "Specific zone: diplomatica.io". Secret: `CLOUDFLARE_DNS_TOKEN`. It can read DNS,
   not change it.
4. **Netlify** (Free). Add new project > Deploy manually (do *not* connect GitHub),
   then rename it under Project configuration (e.g. `diplomatica-standby`). Secrets:
   `NETLIFY_SITE_ID` (Project configuration > Project ID) and `NETLIFY_AUTH_TOKEN`
   (User settings > Applications > Personal access tokens). Add the repository
   **variable** (not secret) `STANDBY_URL` = `https://diplomatica-standby.netlify.app`.
5. **Accounts.** Turn on 2FA (an authenticator app, not SMS) for GitHub, Cloudflare,
   Porkbun, GitLab, Backblaze and Netlify, and save each account's recovery codes
   somewhere off this computer (a password manager plus a printed copy). At Porkbun,
   check the domain has **Domain lock** on and auto-renew on.
6. Run **Actions > Nightly backup > Run workflow** (tick "Also upload a full git
   bundle"), then **Standby deploy** and **Monthly test restore**, and check all three
   are green.

GitHub secrets live at Settings > Secrets and variables > Actions.

## If something goes wrong

First decide what was lost. Do the smallest switch that fixes it.

### A. Cloudflare Pages is down or the deploys are broken, but the Cloudflare account is fine

Point the domain at Netlify inside Cloudflare DNS (about 10 minutes):

1. Actions > Standby deploy > Run workflow, mode **live** (drops the noindex header).
2. Netlify > the standby project > Domain management > Add a domain: `diplomatica.io`,
   then `www.diplomatica.io`. Choose "external DNS".
3. Cloudflare > diplomatica.io > DNS: change the apex record to **A 75.2.60.5** and
   `www` to **CNAME `<name>.netlify.app`**, both **DNS only** (grey cloud). Leave
   MX, TXT and verification records alone.
4. Wait for Netlify to show the HTTPS certificate as issued (minutes), then check
   `https://diplomatica.io/`, `/v1/entities.json` and `/mcp`.
5. Until you switch back, run Standby deploy (mode live) after each merge to main,
   since Netlify is not watching the repo.

### B. The Cloudflare account is compromised or lost

Cloudflare holds the DNS, so move DNS back to Porkbun:

1. Download the newest `dns/diplomatica.io-*.zone` from B2 (B2 web UI > Browse Files).
2. Porkbun > diplomatica.io > Authoritative nameservers: switch to Porkbun's
   default nameservers.
3. Porkbun > DNS records: recreate the records from the zone file, **except** point
   the apex at Netlify (ALIAS `<name>.netlify.app`, or A 75.2.60.5) and `www` at
   CNAME `<name>.netlify.app`. Keep the TXT records (Google, Bing and Site
   Verification) so Search Console stays verified.
4. Email: hello@diplomatica.io was forwarded by Cloudflare Email Routing. Set up
   Porkbun's free email forwarding to the same Gmail, and replace the SPF record's
   `include:_spf.mx.cloudflare.net` with Porkbun's forwarding include (Porkbun shows it).
5. Then steps 1, 2, 4 and 5 of plan A. Nameserver changes can take a few hours to
   reach everyone.

### C. GitHub is compromised or lost

The GitLab mirror becomes the source of truth.

1. Check the mirror's `main` (GitLab > Repository > Commits) is the last good commit.
   If GitHub was tampered with, the newest Sunday bundle in B2 is a second check:
   `git clone -b main diplomatica-YYYY-MM-DD.bundle diplomatica`.
2. The live site keeps serving its last deploy. To deploy new changes, connect
   Cloudflare Pages (Settings > Builds > Git repository) or the Netlify project
   (it builds with `netlify.toml`) to the GitLab project, or build locally and
   deploy with `npx netlify-cli deploy --prod --dir dist --functions netlify/functions`.
3. The scheduled data refreshes (GitHub Actions) stop until the repo has a home again.

### D. Everything is gone at once

Any copy of the newest site zip in B2 is the whole website. Unzip it and upload the
folder to any static host: Netlify ("Deploy manually", drag the folder in), Cloudflare
Pages, or anywhere that reads `_redirects`. The repo bundle restores the code and data.

### E. Porkbun (the domain registrar) is compromised

This is the hardest to undo, so prevention matters most: 2FA, domain lock, a unique
password, and recovery codes. If it happens, contact Porkbun support at once
and ask them to lock the domain. The site and
backups are untouched and can serve from `<name>.netlify.app` meanwhile.

## Switching back

Repoint DNS to Cloudflare Pages (`diplomatica-b8o.pages.dev`, proxied), then run
Standby deploy in **standby** mode so the Netlify copy carries noindex again.

## The monthly test restore

On the 1st of each month `restore-test.yml`:

- downloads the newest site zip, unzips it and runs `scripts/backup/check-site.mjs`
  (key pages present, every `/v1` JSON file parses, 3,000+ files, 200+ entities), and
  fails if the copy is more than 2 days old;
- downloads the newest repo bundle, verifies it, clones `main` and rebuilds the site
  from it;
- checks the newest DNS export is recent;
- checks the GitLab mirror's `main` is in GitHub's history and no more than 30
  commits behind;
- loads key pages, the API and the `/mcp` server from the Netlify standby, and checks
  it was deployed within 8 days and still carries noindex.

A failure sends GitHub's normal failed-workflow email. Once a year, also do plan A
for real for five minutes (on a quiet morning) to confirm the DNS steps.
