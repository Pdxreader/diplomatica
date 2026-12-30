# Bulk data license (planned, not on sale)

`/bulk-data-license/` (9 languages) describes a planned license for the
resale-safe Diplomatica data as files. It is a demand test: prices are launch
prices (`PLANS` in `src/lib/bulk-license.js`), there is no checkout and no `Offer` markup, and the page asks people to email
hello@diplomatica.io.

## Offers

Since 2026-12-30 the page leads with small offers for AI builder teams: AI Starter Pack ($199,
one release, one agent or app), Builder API (price from `src/lib/plans.js`, links to
`/pricing/`), Team ($500 to $2,000 a year) and Custom (by quote; company-wide use and
redistribution rights are here). There is no $5,000+ list price until small offers sell. Each
email button names the offer in its subject line, so replies can be counted by offer.

Do not quote the model test on corrected Factbook entries (12 of 48 right without our
corrections, 47 of 48 with them) as a result of this pack: those corrections are `facts-cited`
and are not in it until a lawyer clears them.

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
writes one release folder (default `exports/bulk/<version>`, git-ignored, about 1.5 GB with every add-on, 560 MB of it companies.csv).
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
| us-arms-sales | DSCA 36(b)(1) notices: search via the Federal Register API, texts from GovInfo (www.govinfo.gov, GPO's official copy; public domain) | federalregister.gov redirects automated full-text downloads to an unblock page, so texts come from GovInfo (host allowed 2026-12-27). 2026-12-27: 2,016 notices found, 1,211 parsed (1997-2026, 74 places, 984 with a value); about 790 older notices print the notification as scanned images, so they have no parseable text. Taiwan buys through TECRO (mapped to taiwan); NATO agency purchases keep the buyer name with no place. Contact names in the notices are never parsed. |
| ports | NGA World Port Index (public domain) | Not fetched yet: msi.nga.mil returned an outage page on 2026-12-20. |
| grounding-chunks (+ .jsonl) | Written from `latest` (our work; facts keep their own licences) | One passage per place and topic with numbered citations; no embeddings shipped (buyers embed with their own model). |

Before selling the security add-on: lawyer check of screening-list reuse (ITA API terms are
silent on redistribution; the underlying lists are US government works) and of whether to
offer individuals at all.

## Reference add-on (second wave, Jed approved 2026-12-20)

`scripts/lib/data-pack-reference.mjs`. Four tables come from data the site already holds, so
`npm run build:pack` adds them with no download; the page counts them at build time.

| Table | Built from | Notes |
| --- | --- | --- |
| travel-advisory-history | `data/advisories/history/` (8 issuers) | Only issuers whose licence is commercial "yes" (all 8 today; Germany and Australia are not collected). Key: place, issuer, retrieved_at, issued_at. |
| airports | `datasets/ourairports/airports.json` (public domain) | Large/medium plus smaller ones with scheduled service, as on the site. |
| alliance-memberships | Wikidata memberships (`datasets/wikidata-groups`) | Wikidata rows are "review" in the licence gate; a group goes in only when its count matches the person-checked official count in `data/groups.json` (all 17 on 2026-12-20). Labelled CC0, source `diplomatica-groups`. |
| regional-holidays | `datasets/public-holidays/subdivisions/` | Differences from the national calendar (add, remove, weekend). |
| factbook-history | MilkMp CIA World Factbooks Archive 1990-2025, pinned commit c956276 | `npm run fetch:pack-extras -- factbook-history` (or `FACTBOOK_ARCHIVE_DIR=<clone>`), writes `exports/raw/factbook-history/rows-<year>.jsonl.gz`. Text is US government work; archive says CC0 in the README and MIT in LICENSE, so the MIT notice is in LICENSES.md. Noise fields dropped (field_name_mappings IsNoise); about 20,000 rows for places we don't carry (former states such as Serbia and Montenegro, Netherlands Antilles) are left out. 1,041,068 rows, 261 places, 334 field names. |

## Business and markets add-on (third wave, Jed approved 2026-12-22)

`scripts/lib/data-pack-business.mjs`; fetch with `npm run fetch:pack-extras -- minerals companies country-scores internet-speeds`.

| Table | Source and licence | Notes |
| --- | --- | --- |
| minerals | USGS Mineral Commodity Summaries 2026 (public domain) | Read from DataHub's copy at a pinned commit, because sciencebase.gov is not on the environment's allowed hosts. Tonnes, world share and rank are ours; share and rank are blank where USGS gives no matching world total. New edition each January or February: change `COMMIT`. |
| companies, company-ownership, companies-by-country | GLEIF LEI Golden Copy (CC0), from GLEIF's bucket on AWS Open Data | Active entities only. Sole proprietors and street addresses are left out (personal data). Only entities with an LEI, so never present the counts as "number of businesses". Needs about 3 GB of memory and several minutes. No GLEIF logo or endorsement. |
| country-scores | World Bank Business Ready 2025 (CC BY 4.0, added 2026-12-23, about 100 economies, no single overall score); UNDP HDI and related indices, HDR 2026 (CC BY 3.0 IGO); World Bank Women, Business and the Law (CC BY 3.0 IGO in the API metadata, CC BY 4.0 in the catalog); Transparency International CPI 2025, 2012 on (CC BY 4.0) | UNDP recalculates all years each edition: replace the series whole, never mix, and update when a new edition is out (UNDP's terms ask for this). TI asks that its scores are not changed: keep scores and ranks as published. The CPI workbook also holds ratings from the surveys behind the index (EIU, Freedom House and others); those are not ours to sell and are never read. |
| internet-speeds | Measurement Lab NDT monthly country statistics (CC0) | From January 2020. M-Lab turns latency percentiles around (p10 is the slow end), so columns say slow and fast. `enough_tests` is false under 100 tests. |
| corporate-tax-rates, withholding-tax-rates, treaty-tax-rates | OECD Corporate Tax Statistics (OECD terms: any use with credit, for OECD's own data) | Added 2026-12-23; code in the private pack repo. Headline rates only. Treaty rates give one rate per kind of income; a few pairs have two entries, kept and flagged. The dataset pages name no third-party owner. |
| energy, energy-monthly | US EIA International Energy Statistics (public domain) | Added 2026-12-23; code in the private pack repo. One unit kept per measure. About half of the yearly values are true zeros (a place with no coal output, for example), so do not sell on the row count. Former states are left out. |
| contract-awards, contracts-by-country | World Bank contract awards, FY2017 on (CC BY 4.0) | Added 2026-12-24; code in the private pack repo. 83,347 individual consultant contracts left out. A supplier name is kept only when it reads like an organization, so about a third of names (14% of the value) are withheld, including some short company names. Shared contracts are split equally by the World Bank. |

Waiting: State Department per diem and living-cost tables (allowances.state.gov did not answer on
2026-12-23 or 2026-12-24).
Waiting: CEPII BACI trade flows (Etalab Open Licence 2.0, but built from UN Comtrade). Not
included until CEPII confirms resale in writing.

`npm run build:pack` now asks Node for up to 12 GB of memory, because of the company table.

## Before anything is sold

1. The company (WA LLC) exists, and the site names it instead of the founder.
2. A lawyer writes the data license (grant, redistribution limits, attribution pass-through
   for CC BY / OGL rows, warranty and liability caps, term and renewal).
3. A lawyer reviews `wb-wgi` (World Bank WGI is CC BY 4.0 but aggregates other surveys)
   and `ucdp-*` (CC BY 4.0) for resale, and confirms the `facts-cited` and Wikidata rules.
4. A lawyer checks the company tables (names of firms can include a person's name), the contract supplier names and the CPI and HDI terms,
   that the OECD withholding and treaty rates are the OECD's own data, and EIA's use of commercial inputs.
5. US arms sales and ports are fetched, or their "in preparation" lines are dropped.
6. Billing (Stripe or invoices) and delivery (signed download links or a bucket).
7. Then replace the launch prices and the "Planned, not on sale yet" note in every
   language file (`src/i18n/bulk-license/{lang}.js`).
