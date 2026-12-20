# Bulk data license (planned, not on sale)

`/bulk-data-license/` (9 languages) describes a planned yearly license for the
resale-safe Diplomatica data as files. It is a demand test: prices are placeholder
ranges, there is no checkout and no `Offer` markup, and the page asks people to email
hello@diplomatica.io.

## What is in the pack

`src/lib/bulk-license.js` counts it at build time with the same gate as
`scripts/export-bulk.mjs` (`scripts/lib/export.mjs`): only rows whose license has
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
