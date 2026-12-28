# Datasets

Each folder here is one **source**. The site and the API pick up every folder
automatically: drop a new one in, run `npm test`, and its facts appear on country
pages, field pages, rankings and `/v1` responses.

This follows the data scope spec (Part 4): facts are **observation** rows, and pages
read a **current value** view (latest period per entity and field, then the
source with the highest `priority`). Nothing is overwritten; a newer value is a
new row.

```
datasets/<source-id>/
  source.json         one source row
  fields.json         field catalog rows this source introduces (optional)
  observations.json   observation rows (or an observations/ folder of per-entity files)
```

## source.json

```json
{
  "id": "wb-wdi",
  "publisher": "World Bank",
  "dataset": "World Development Indicators",
  "url": "https://data.worldbank.org/",
  "license_id": "cc-by-4.0",
  "cadence": "quarterly",
  "priority": 50,
  "last_checked": "2026-12-02"
}
```

`license_id` must exist in `data/licenses.json`. Priority: the Factbook import is 10,
Diplomatica's derived values are 20; fresh official sources should be 50 or more so
they win when they cover the same period.

## fields.json

```json
[
  {
    "key": "economy.gdp_growth_real",
    "category": "economy",
    "label": "Real GDP growth rate",
    "description": "Annual change in real GDP.",
    "unit": "percent",
    "value_type": "number",
    "aliases": [],
    "factbook_name": "Real GDP growth rate",
    "tier": "free",
    "rankable": true,
    "higher_is": "better"
  }
]
```

Keys are `category.field_name` in snake case, at most 40 characters, with no units or years,
and never change once published. If a key must be renamed after launch, list the old key in
the field's `aliases` array (or in `FIELD_ALIASES` in `scripts/lib/fields.mjs` for Factbook
fields): the site, API and redirects then send the old key to the new one. Reuse an
existing key (see `datasets/cia-factbook/fields.json` or `/v1/fields.json`) when your source
measures the same thing; only list new keys here. Categories are listed in
`scripts/lib/fields.mjs`. `tier: "premium"` keeps a field off public pages and the public API.

## observations.json

```json
[
  {
    "entity_id": "france",
    "field_key": "economy.gdp_growth_real",
    "value": 1.1,
    "value_num": 1.1,
    "unit": "percent",
    "period": "2025",
    "as_of": "2026-10-14",
    "source_id": "wb-wdi",
    "license_id": "cc-by-4.0",
    "method": "reported",
    "note": null,
    "retrieved_at": "2026-12-02"
  }
]
```

Instead of `entity_id` you can give `iso3` (e.g. `"FRA"`) or `gec` (the CIA code, e.g. `"FR"`).
`method` is one of `reported`, `estimate`, `forecast`, `derived`, `factbook_final`. Forecast rows
are stored but never shown as the current value, so a projection can't beat an actual.
Give each period its own row: values for 2023, 2024 and 2025 are three rows.

### Optional columns for fresh sources

Rows from a specific release (a monthly jobs report, an annual data brief) should also say
which release they came from, so pages and the API can cite it exactly:

- `release`: the release's title and date, e.g. `"The Employment Situation, October 2026, released 6 November 2026"`.
- `url`: the release page or table the value was read from (the source's `url` stays the dataset's home page).

`source.json` may set `short_name` (e.g. `"BLS"`), used in tables and tiles where the full
publisher name is too long.

### Value shapes

`value` is a number, or an object with any of:

- `text`: the value as written (may hold `<strong>`, `<em>` and `<br>`).
- `items`: labelled sub-values, `[{ "label": "male", "text": "76.5 years" }]`.
- `list`: an array of strings for list-type values (leaders, largest states, causes of death);
  set `"ordered": true` when the order is a ranking.
- `note`: a note shown under the value.

Long Factbook text that is really a list (parties, member organizations, natural resources)
or a set of shares (religions, export partners) is split for display by the rules in
`src/lib/display.js`; the stored text is not changed. Add a key there to give a new text
field the same treatment.

## Refreshing

`scripts/refresh/` holds one script per open source. The **Refresh data** GitHub Action runs them
(monthly on the 6th, by hand from the Actions tab, or on a `claude/**` or `data/**` branch that changes
the scripts), runs the tests and commits the result; on main it opens a pull request instead.
GitHub's runners can reach the source APIs; the build never calls them. An unchanged value keeps its
first `retrieved_at`, so a run only shows up in git when a number moved or a new release came out.

## Licensing gate

Every row needs a `license_id`. `npm run build:pack` (the paid bulk files, also `npm run export:bulk`) refuses any row
whose license's `commercial` value is not `yes`, so share-alike or ask-first data can be
shown free on the site but never ends up in files we sell.

## Current sources

- `cia-factbook/`: the final CIA World Factbook edition, built by `npm run import:factbook`.
- `us-*` (Census Bureau, BEA, BLS, CDC/NCHS, CBO, Joint Economic Committee, EIA, Defense
  Department, Treasury, official officeholder pages): 2025 and 2026 releases for the United
  States, the reference country page. All are US government works in the public domain. Each
  row names its release and URL. To refresh one, add a row with the new period; older rows stay.
- `ap-election-calls/`: election outcomes restated from Associated Press race calls (as reported
  by NPR). License `facts-cited`: shown on the site, kept out of paid files until reviewed.
- `wb-wdi/`: World Bank World Development Indicators for every country (25 indicators, latest three
  years), built by `npm run refresh:wb`. CC BY 4.0, except series the World Bank republishes from
  IMF, ITU, SIPRI and UN IGME, which carry `wdi-third-party` (shown on the site, kept out of paid files).
- `un-wpp/`: UN World Population Prospects (CC BY 3.0 IGO), built by `npm run refresh:wpp`. Median age
  for every place, and population, growth, life expectancy, birth, death, fertility and infant
  mortality for places the World Bank skips (Taiwan, the Holy See and most territories).
- `tw-dgbas/`, `ps-pcbs/`: hand-entered releases from Taiwan's statistics office (DGBAS, Open
  Government Data License) and the Palestinian Central Bureau of Statistics (attribution terms), each
  row naming its release and URL. Refresh by adding a row for the new period.
- `wikidata-leaders/`: current heads of state and government from Wikidata, built by
  `npm run refresh:leaders`. License `cc0-community`. Wikidata has stale and vandalised entries, so a
  leader is published only when the Factbook's final edition names the same person in the same role,
  or when the change is listed in `approved.json` with the news or official page it was checked
  against. Where Wikidata is wrong, `corrections.json` names the checked officeholder; a correction
  applies only while Wikidata still shows the person it replaced. Everything else is listed in `review.json`; that page keeps its last published leaders (or the
  Factbook text if it never had any). A role Wikidata stops returning is also listed in `review.json`
  and the last published leaders stay. To approve a change, add it to `approved.json` and run
  `npm run refresh:leaders -- --offline`. `npm run check:leaders` (run in CI and before the refresh
  commits) fails if a published name is not justified or a published role disappears; a role that
  really ended goes in `allowed-removals.json` with an evidence URL. Refresh workflows never commit to
  the branch they ran on (see `.github/workflows/refresh-data.yml`).
- `diplomatica-derived/`: values we calculate (population density), built by `npm run build:derived`.
  It is the smallest working example of a dataset.
- `iana-tz/`, `public-holidays/`: time zones, UTC offset, daylight saving (next clock changes), the capital's
  IANA zone, weekend days and national public holidays for this year and next, built by `npm run refresh:time`
  from two pinned Python packages (`pip install -r scripts/refresh/requirements.txt`): `tzdata` (the IANA tz
  database, public domain) and `holidays` (MIT). Holiday year pages live at `/holidays/<id>/<year>/` with an
  `.ics` calendar file.
- `official-holiday-notices/`: other governments' official holiday lists, entered by hand in `notices.json`.
  `notices` sets a year to announced or gazetted (per country, and per region), `corrections` fixes dates the
  library has wrong, and `region_rules` copies a holiday between regions. `npm run refresh:time` applies it, and
  stops if a correction no longer matches the library. China has its own folder, `cn-state-council-holidays/`.
- `us-state-travel/`, `uk-fcdo-travel/`: the US State Department advisory level (1 to 4, with its reasons) and
  the UK FCDO's travel advice (from "see our advice" to "advise against all travel"), built by
  `npm run refresh:travel` and refreshed daily by the Travel advisories workflow. The UK data is under the
  Open Government Licence v3.0. The script refuses to write if fewer than 150 places come back.
- `ilo-ilostat/`: average monthly earnings (US$ and PPP), the monthly minimum wage and average weekly hours
  worked, from the ILO's ILOSTAT API (CC BY 4.0), built by `npm run refresh:ilo`. Keeps each country's latest
  three years from 2015 on. The ILO API is not reachable from every network; the Refresh data workflow runs it.
- `usda-psd/`: crops and food trade from the USDA Foreign Agricultural Service Production, Supply and Distribution
  (PSD) database (CC BY 4.0 as listed on data.gov), built by `npm run refresh:usda` from the bulk CSV (no API key).
  Production, domestic use, imports and exports of 14 crops and meats (`agriculture.*`, in metric tonnes) for the last
  three marketing years USDA has estimated; the projection for the year just starting is left out. World totals are
  the sum of every country row. USDA reports the European Union as one place for most commodities. Check
  `unmatched.json` and `catalog.json` after a refresh. Pages: `/food/`, `/food/{crop}/` and the country page section.

## Finance datasets (currencies and crypto)

Currencies and coins are assets, not places, so finance datasets have `"scope": "finance"` in `source.json`
and keep their rows in `assets.json` instead of `observations`. Rows have the usual columns (`field_key`,
`value`, `period`, `as_of`, `source_id`, `license_id`, `method`, `retrieved_at`) with `asset_id`
(`currency:jpy`, `crypto:bitcoin`) in place of `entity_id`. Field keys are listed in `data/finance-fields.json`.
Price history sits next to them in a compact column file (`history.json`: `dates` plus one array per code).
The country loader never reads these; `src/lib/finance.js` does. The **Finance rates** workflow refreshes them
four times a day and commits straight to main.

- `ecb-eurofxref/`: ECB euro foreign exchange reference rates (about 30 currencies, daily), `npm run refresh:ecb`.
  License `ecb-reuse` (free reuse, including commercial, with "Source: ECB statistics"; figures stored as published).
- `nbp-rates/`: Narodowy Bank Polski average rates, table A (daily) and B (weekly, about 115 more currencies),
  `npm run refresh:nbp`. License `nbp-reuse` (credit nbp.pl, give the date, say the data was processed).
- `coingecko/`: price, market cap, volume, supply and daily price history for the coins in `data/coins.json`,
  `npm run refresh:crypto` (needs the `COINGECKO_API_KEY` secret; without it, the slow keyless API). License
  `coingecko-api`: shown on web pages with "Powered by CoinGecko", never in `/v1`, MCP or bulk files.
  `review.json` lists top-100 coins we neither cover nor exclude.

`data/currencies.json` (which places use which currency) is built by `npm run build:currencies` from the Factbook.
`data/coins.json` holds the coin list and our CC BY 4.0 explainers; edit it by hand.

## Change log

`data/changes/{entity}.json` records every value a country page showed that a newer or
revised figure replaced (both sides keep their period, source and license). It is built
from the git history of this folder by `node scripts/build-changes.mjs`, which the
"Change log" workflow runs after datasets change on main (and the travel advisory
workflow runs before it commits). Country pages show it under "What changed recently?",
and `/freshness/` and `/v1/changes.json` show the latest changes site-wide. You do not
need to run it by hand; if you do, it only adds entries it has not recorded yet.
