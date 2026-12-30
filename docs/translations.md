# Translations

diplomatica.io is published in English (at `/`) and eight more languages, each in its
own folder: Spanish `/es/`, Chinese (Simplified) `/zh/`, Japanese `/ja/`, Korean `/ko/`,
Arabic `/ar/` (right-to-left), French `/fr/`, Portuguese `/pt/` (Brazil) and German `/de/`.

## What is translated

| Page | Path | Notes |
| --- | --- | --- |
| Home | `/{lang}/` | |
| Countries list | `/{lang}/countries/` | sorted in the language's own order |
| Country pages | `/{lang}/country/{id}/` | summary, key figures, leaders, questions and answers, latest official figures, rankings, neighbours, sources, citation |
| Rankings index and pages | `/{lang}/rank/`, `/{lang}/rank/{key}/` | public rankings only; military, conflict and risk rankings stay in the English security section |
| llms.txt | `/{lang}/llms.txt` | short guide in the language, with every translated page |

World Finance (`/finance/`, `/currencies/`, `/crypto/`) is translated too (`/{lang}/finance/` ...):
- One template per page type in `src/components/finance/pages/`; English routes and `src/pages/[lang]/...` routes are thin wrappers that pass `lang`.
- Interface text: `src/i18n/finance/{lang}.js` (same keys as `en.js`; `tests/finance-i18n.test.mjs` checks). Templates avoid articles and gender ("Currency in X: name") because currency names come from CLDR.
- Currency names: Unicode CLDR via `Intl.DisplayNames`; numbers and dates via `Intl`.
- Coin guides: `data/i18n/finance/{lang}.json` (`about`, prose `created_by`, and the shared `kind` and `consensus` phrases keyed by the English text). When you add or edit a coin in `data/coins.json`, add its translation in all 8 files or the test fails. Names joined by "and" and supply caps like "21 million BTC" are translated automatically.
- Coin and token names stay as their projects write them (Bitcoin, Solana).

Site search works in every language: the header button (or `/`, Ctrl/Cmd+K) opens it on
every page, `/{lang}/search/?q=` shows full results, and the box on the home and countries
pages uses it too (the countries box also filters the list). Text is in `src/i18n/search.js`
(one block per language with the same keys; `tests/search.test.mjs` checks), including the
words people type for key figures and leaders (`factWords`, `leaderWords`). The index files
(`/search/{lang}.json`) are built after the site by `scripts/build-search-index.mjs` from
each language's own built pages, so a new translated page is searchable with no extra work.
The country page section bar and collapsible sections (`src/components/PageBar.astro`) use
the `page` block of the same file.

Airports (`/airports/`, `/airports/{id}/`) are translated too (`/{lang}/airports/` ...): templates in
`src/components/airports/`, all text in `src/i18n/airports.js` (one block per language with the same keys;
`tests/airports.test.mjs` checks). Airport and city names stay as OurAirports writes them.

Crops and food trade (`/food/`, `/food/{crop}/` and the section on country pages) are translated too
(`/{lang}/food/` ...): templates in `src/components/food/`, all text in `src/i18n/food.js` (one block per
language with the same keys; `tests/food.test.mjs` checks). The drawn maps' own legends are in English; their
alt text and captions are translated.

Country vs country pages (`/compare/`, `/compare/{a}-vs-{b}/`) are translated for the curated pairs in
`src/lib/versus.js` (`/{lang}/compare/...`): templates in `src/components/versus/`, text in
`src/i18n/versus.js` (`tests/versus.test.mjs` checks the keys). The interactive tool for any other pair
stays English at `/compare/?a=...&b=...`; old `/compare/{a}-vs-{b}/` links for other pairs are sent there
by the 404 page.

Written analysis (12 of those pairs, five airport pages, nineteen country pages and five list guides):
hand-written text per page and language in `src/i18n/analysis/{lang}.js` (country pages and list guides in
`src/i18n/analysis/places/{lang}.js`, their figures and claims in `src/lib/analysis-places.js`), numbers filled in from cited data by `src/lib/analysis.js`. Every language
has the same pages and the same `{tokens}` (`tests/analysis.test.mjs` checks). When a data refresh makes a
sentence untrue the test fails and names the page: rewrite that sentence in all nine files. The G20, NATO,
BRICS and ASEAN text is English only, like the rest of `/groups/`. Refresh the series with
`node scripts/refresh/wb-long-run.mjs`.

The audit of the CIA World Factbook's final edition (`/cia-world-factbook-errors/`, `/{lang}/...`) keeps its
confirmed lines in `data/factbook-audit/findings.json` and its logic in `src/lib/factbook-audit.js`; text per
language is in `src/i18n/guides/errors/{lang}.js`. The Factbook's words stay in English (read from
`datasets/cia-factbook`), correct values are small tokens each language writes in its own words, and the chart's
labels are in English with translated alt text and caption. The CSV, JSON and Markdown copies are English only.
Add a line only when an official document confirms that exact point (`tests/factbook-audit.test.mjs`).

Two guides are translated too: How to cite country data (`/how-to-cite-country-data/`) and Country
facts API for AI assistants (`/country-facts-api-for-ai/`), at `/{lang}/...`. Templates in
`src/components/guides/`, text in `src/i18n/guides/{lang}.js` (same keys as `en.js`; `tests/guides.test.mjs`
checks), worked examples built from live facts in `src/lib/guides.js`. Each language also shows its local
citation standard first where there is one: GB/T 7714 (zh), SIST 02 (ja), ABNT (pt), ISO 690 (fr, de).

Six reference guides and the hub follow the same pattern: `/guides/`, `/how-to-cite-cia-world-factbook/`,
`/country-codes/`, `/capital-cities/`, `/countries-by-continent/`, `/gdp-explained/` and
`/why-population-figures-differ/`. Text in `src/i18n/guides/more/{lang}.js` (same keys as `more/en.js`,
merged into `guideStrings()`), live tables from `src/lib/guides-data.js`. Place names are filled in from
CLDR/Wikidata, so sentences put them after a colon or in parentheses where grammar would need an article
or particle (fr, pt, de, ko).

Eight list guides answer common searches the same way: `/largest-economies-in-the-world/`,
`/richest-countries-in-the-world/`, `/most-populous-countries/`, `/largest-countries-by-area/`,
`/smallest-countries-in-the-world/`, `/landlocked-countries/`, `/countries-with-the-most-time-zones/` and
`/life-expectancy-by-country/`. One template (`src/components/guides/ListGuide.astro`), data and prose
numbers from `src/lib/list-guides.js`, text under the `lists` key in `src/i18n/guides/lists/{lang}.js`.
`tests/list-guides.test.mjs` checks the text in every language and the facts the prose states in words.

The world clock (`/time/`, `/time/utc/`, `/time/meeting-planner/`, `/time/{place}/`) is translated at `/{lang}/time/...`
for the hub, UTC page and meeting planner, every city page, and the places listed in `TIME_TRANSLATED` in
`src/lib/time-paths.js` (population of 10 million or more plus a few smaller places people look up; the other
places have English pages only, to stay inside Cloudflare's 20,000-file limit). Templates in `src/components/time/`,
text in `src/i18n/time.js` (`tests/time.test.mjs` checks the keys). Zone names ("Japan Standard Time", "日本標準時")
come from CLDR via `Intl`; city names are in `TIME_CITIES`; holiday names stay in English, as python-holidays
writes them. The drawn world time zone map and planner example keep English legends; their alt text and captions are translated.

Sanctions (`/sanctions/`) belongs to the security section and stays English, like the rest of it.

Long Factbook prose (background, government text and so on) and the full field list stay
on the English page; each translated country page links to it. Lessons (`/teach/`),
the security section and the standard pages stay English for now.

## How it works

- `src/i18n/locales.js`: the languages, their hreflang codes, and which English paths have translations.
- `src/i18n/strings/{lang}.js`: interface text, field labels, units and the question and answer
  templates. Every file has the same keys as `es.js` (`tests/i18n.test.mjs` checks).
- `src/i18n/format.js`: numbers, money, dates and lists through `Intl` (Unicode CLDR).
- `src/i18n/names.js`: country names from CLDR, a hand-checked list for places with no ISO code,
  and capitals and leaders from `data/i18n/wikidata-names.json`.
- `src/i18n/country.js`: builds the translated parts of a country page from cited values.
  Answers quote the same observations as the English answers, so every sentence keeps its source.
- `src/layouts/Base.astro`: `<html lang dir>`, hreflang links (plus `x-default` to English),
  `og:locale`, the language menu, and a dismissable banner offering the page in the browser's
  language. Nothing redirects by IP or browser language.
- Sitemaps: one per language (`/sitemap-es.xml` ...), listed in `/sitemap.xml`.
- API: `/v1/entities.json` has `names` in every language and `/v1/entities/{id}.json` has `i18n`
  (name, capital, page URL). The MCP server's search matches names in every language.

## Capitals and leaders from Wikidata

`npm run i18n:names` fetches capital and leader names into `data/i18n/wikidata-names.json`.
The build never calls Wikidata and falls back to English names when the file lacks one. The
GitHub Action "Translated names" runs it monthly (pull request) and on `claude/**` branches
that change the script (pushed to `i18n-names/<branch>`, never to the branch itself, so
merging a PR cannot carry unreviewed names). A capital is only translated when Wikidata's capital
matches the one the English page shows.

## Review status

All translations were written with AI assistance (Claude) and have **not yet been checked by
native speakers**. Priorities for a paid review, when there is budget: the home page and the
question and answer templates (`qa` in each strings file) for each language, then the field
labels. Arabic and Korean templates handle grammar (particles, number agreement) by
rephrasing; French, Portuguese and German put the country name before a colon because
CLDR names carry no article.

## Adding a language

1. Add it to `LOCALES` in `src/i18n/locales.js`.
2. Copy `src/i18n/strings/es.js` to the new code, translate it, and import it in `strings/index.js`.
3. Add names for the places in `MANUAL` (`src/i18n/names.js`) and the Wikidata code in
   `scripts/i18n/wikidata-names.mjs` if it differs.
4. `npm test`, `npm run build`, `npm run check:seo`.

## Widgets

`/widgets/` and the embeddable widgets are in all nine languages. Text is in
`src/i18n/widgets/{lang}.js` (same keys as `en.js`; `tests/widgets.test.mjs` checks). The country
card is one page, `/embed/country/?c={id}&lang={lang}&theme=dark|auto`, filled from
`/embed/data/cards-{lang}.json` (built from `src/lib/widgets.js`), so it adds one file per
language rather than one per country. Translated ranking charts are at `/embed/{lang}/rank/{key}/`
for each translated ranking. Embed pages are noindex and stay out of the sitemaps.

## World Monitor

`/world-monitor/` and its feeds (`feed.xml` RSS, `feed.json` JSON Feed) are in all nine
languages (`/{lang}/world-monitor/feed.xml` ...). Text is in `src/i18n/monitor.js` (same keys
in every language; `tests/monitor.test.mjs` checks). Event titles, roles, place names and
numbers are translated; source names and text values (a travel advisory's wording, a
Factbook text) stay in English and carry `lang="en"` on the page. The Security Monitor
(`/security/monitor/`: sanctions, military and conflict data) is English only, like the rest
of the security section.

## Brand guide

`/brand/` (brand guide and press kit) is in all nine languages. Text is in
`src/i18n/brand/{lang}.js` (same keys as `en.js`; `tests/brand.test.mjs` checks). The logo
files, X header and share card are shared by every language; their alt text is translated.
The wordmark, font names, hex codes and the X header's English tagline stay as they are.

## Bulk data license

`/bulk-data-license/` (planned paid license, not on sale) is in all nine languages. Text is
in `src/i18n/bulk-license/{lang}.js` (same keys as `en.js`; `tests/bulk-license.test.mjs`
checks). Source names, license names and the chart (an SVG with English labels) stay in
English; the chart's alt text and caption are translated. See `docs/bulk-data-license.md`.
