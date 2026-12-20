# Bulk data license (planned, not on sale)

`/bulk-data-license/` (9 languages) describes a planned yearly license for the
resale-safe Diplomatica data as files. It is a demand test: prices are placeholder
ranges, there is no checkout and no `Offer` markup, and the page asks people to email
hello@diplomatica.io.

## What is in the pack

`src/lib/bulk-license.js` counts it at build time with the same gate as
`scripts/build-data-pack.mjs` (`scripts/lib/export.mjs`): only rows whose license has
`commercial: "yes"` in `data/licenses.json`. Left out automatically:

- `wdi-third-party`: World Bank series compiled by IMF, ITU, WHO, SIPRI, UN IGME.
- `cc0-community`: Wikidata leaders and group memberships, until spot-checked.
- `facts-cited`: facts restated from news reports.
- `coingecko-api` (`commercial: "no"`): never in the API, MCP or bulk files.

Sources we never import because their terms forbid resale or need share-alike are listed
in `NOT_CARRIED` (Freedom House, WHO, ITU, IMF, UN Comtrade, V-Dem, UNESCO UIS, FAOSTAT).
A new source joins the pack only when its license row says `commercial: "yes"`.

Package art (box hero, 1200x800 WebP + 600w, and the share card) is drawn by
`node scripts/media/build-bulk-package.mjs` into `public/media/bulk/` and
`public/media/cards/bulk-data-license.jpg`. Real sample rows for Japan are drawn at build
time as `/media/data/country-data-pack-sample-rows-japan.svg`.

The free sample (`/bulk-data-license-sample.csv`) is every pack row for the countries in
`SAMPLE_IDS`. The chart is `/media/data/resale-safe-country-data-by-source.svg`; see above for the share card.

## Building the pack files

`npm run build:pack -- [out-dir] [--previous <last-release-dir>] [--version 2026.12.20]`
writes one release folder (default `exports/bulk/<version>`, git-ignored, about 160 MB).
Table logic is in `scripts/lib/data-pack.mjs` (pure, tested in
`tests/data-pack.test.mjs`); `scripts/lib/data-pack-repo.mjs` reads the repo.

| File | What it is |
| --- | --- |
| countries | Code lookup: ISO 2/3/numeric, UN M49, CIA GEC, continent, CIA region, World Bank region, income group and lending type, currencies, web domain, capital, centre point |
| fields | Catalog: definition, unit, topic tags, audience, coverage, sources, licenses, update schedule |
| sources | Publisher, dataset, license, cadence, rows |
| observations (+ .jsonl) | Every row with `row_id`, tags, `audience` (general/security), `value_kind` (official/estimate/forecast/derived/compiled), `period_year`/`period_type`, `is_latest`, `is_stale` (newest value over 5 years old), `diverges_from` (another source over 25% apart, same year and unit), `attribution_required` |
| latest | Newest value per place and field, rank and percentile among sovereign states, per-person figure for money, tonnes, CO2e, deaths, area |
| latest-wide | One row per place, one column per numeric field with 50+ places |
| country-year | Place x year panel, one source per series |
| regional-averages | Count, mean, median, min, max, total (additive units only) by world, continent, CIA region, WB region, WB income group |
| business-days | Every day 2025-2028 per national calendar (same rules as `src/lib/workdays.js`) |
| changes-since-last.csv | Added, changed, removed rows by `row_id` vs `--previous` (header only on a first release) |
| datapackage.json, LICENSES.md, README.md, CHANGELOG.md, RELEASE.json, SHA256SUMS | Frictionless descriptor, licenses and credit lines, quick start, release history, checksums |

Every table is CSV and Parquet. Releases are numbered by date (`YYYY.MM.DD`);
`schema_version` (`SCHEMA_VERSION` in data-pack.mjs) moves only when a column is added
(minor) or removed/renamed (major). Field keys never change, so `row_id` stays stable.
To cut a release: build into a new folder with `--previous` pointing at the last one.

World Bank region, income group and lending type come from `data/codes/wb-countries.json`,
written by `npm run refresh:wb-countries` (in the "Refresh data" Action, since the
container can't reach api.worldbank.org). Until that file exists those columns are blank.

The site publishes the pack's free schema (no data) at
`/bulk-data-license-datapackage.json` for agents and buyers' engineers.

## Add-ons (first wave, Jed approved 2026-12-20)

`npm run fetch:pack-extras` (scripts/pack-extras/run-all.mjs; `NODE_USE_ENV_PROXY=1` in the
cloud container) downloads each add-on into `exports/raw/<source>/` (git-ignored) and writes
`data/pack-extras-summary.json` (counts only, committed for the page). `npm run build:pack`
then adds the tables (scripts/lib/data-pack-extras.mjs); a missing raw file skips that add-on.
The site build never includes add-on data (`withExtras: false`).

| Add-on table | Source and licence | Notes |
| --- | --- | --- |
| sanctions-entries, sanctions-by-country | US Consolidated Screening List (ITA, public domain) + UK Sanctions List (OGL 3.0) | Organizations, ships, aircraft only. Individuals left out (OGL excludes personal data; US people need a privacy review). Denied Persons and ITAR debarred lists left out whole (mostly people); blank-type rows kept only with an organization word in the name. ITA asks for a non-endorsement notice (in LICENSES.md). |
| conflict-events, conflict-country-month | UCDP GED 26.1, CC BY 4.0 (ucdp.uu.se/downloads: "All datasets ... licensed under CC BY 4.0") | Cite the two papers in LICENSES.md. |
| us-security-aid | ForeignAssistance.gov complete CSV on S3 (public domain), streamed and summed | military_usd = FMF, IMET, PKO and DoD-managed; amounts as agencies report (Egypt FMF is missing in recent years). |
| us-arms-sales | DSCA 36(b)(1) notices via the Federal Register (public domain) | Not fetched yet: federalregister.gov full-text endpoints answered "High endpoint volume; temporarily deactivated" on 2026-12-20. Fetcher caches texts, so rerun later. |
| ports | NGA World Port Index (public domain) | Not fetched yet: msi.nga.mil returned an outage page on 2026-12-20. |
| grounding-chunks (+ .jsonl) | Written from `latest` (our work; facts keep their own licences) | One passage per place and topic with numbered citations; no embeddings shipped (buyers embed with their own model). |

Before selling the security add-on: lawyer check of screening-list reuse (ITA API terms are
silent on redistribution; the underlying lists are US government works) and of whether to
offer individuals at all.

## Before anything is sold

1. The company (WA LLC) exists, and the site names it instead of the founder.
2. A lawyer writes the data license (grant, redistribution limits, attribution pass-through
   for CC BY / OGL rows, warranty and liability caps, term and renewal).
3. A lawyer reviews `wb-wgi` (World Bank WGI is CC BY 4.0 but aggregates other surveys)
   and `ucdp-*` (CC BY 4.0) for resale, and confirms the `facts-cited` and Wikidata rules.
4. The 1990-2025 Factbook history (36 editions, CC0 archive) is imported, since the page
   lists it as "in preparation".
5. Billing (Stripe or invoices) and delivery (signed download links or a bucket).
6. Then replace the placeholder prices and the "Planned, not on sale yet" note in every
   language file (`src/i18n/bulk-license/{lang}.js`).
