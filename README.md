# Diplomatica Factbook

Clear, cited facts about every country, for people and AI agents. The base layer is the
final edition of the CIA *World Factbook* (public domain; discontinued February 2026).
New datasets slot in beside it.

## What's here

- **Static site** (Astro): home with search, `/countries/`, `/country/{id}/`, `/fields/`,
  `/field/{key}/`, `/rank/{key}/`, `/compare/{a}-vs-{b}/`, `/sources/`, `/data/`, `/about/`.
- **JSON API** built as static files: `/v1/entities.json`, `/v1/entities/{id}.json`,
  `/v1/fields.json`, `/v1/fields/{key}.json`, `/v1/fields/{key}/ranking.json`,
  `/v1/sources.json`, `/v1/licenses.json`. Every fact carries source, license, period,
  `as_of`, a `cite` string and a permanent `url`.
- **For AI agents**: `/llms.txt`, schema.org JSON-LD on every country page, `sitemap.xml`,
  permanent anchors per fact (`/country/france/#people.population`).

## Data model

Follows the data scope spec, Part 4 ("Diplomatica Factbook: Data Scope Spec"):

| File | Table |
| --- | --- |
| `data/entities.json` | `entity` (id slug, ISO2/3, M49, GEC, names, kind, region, capital, centroid) |
| `data/licenses.json` | `license` |
| `datasets/*/source.json` | `source` |
| `datasets/*/fields.json` | `field` catalog (`category.field_name` keys) |
| `datasets/*/observations*` | `observation` rows |
| `src/lib/data.js` | the `current_value` view, rankings and the API fact shape |

See [`datasets/README.md`](datasets/README.md) to add a dataset.

## Commands

```sh
npm install
npm run fetch:factbook     # clone the CC0 factbook.json mirror at a pinned commit into vendor/
npm run data               # import the Factbook, then build derived values
npm test                   # validate entities, datasets and text parsing
npm run dev                # local site at http://localhost:4321
npm run build              # static site and API in dist/
```

The imported data is committed, so `npm run build` works without fetching the mirror.

## Hosting

`dist/` is plain static files. `public/_redirects` and `public/_headers` are in Cloudflare
Pages / Netlify format: they let the API answer without `.json`, serve
`/compare/{a}-vs-{b}/`, and allow cross-origin API calls. Not deployed yet.

## Sources

- CIA World Factbook final edition via [factbook/factbook.json](https://github.com/factbook/factbook.json) (CC0).
- Country code crosswalk (GEC to ISO) from [datasets/country-codes](https://github.com/datasets/country-codes) (ODC PDDL), with manual fixes for Serbia, Kosovo, Svalbard, Jan Mayen, Gaza Strip, West Bank and US Pacific islands.
