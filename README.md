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
- **MCP server** at `/mcp` (Cloudflare Pages Function in `functions/mcp.js`, logic in `src/mcp/server.js`): read-only tools over the JSON API. Registry entry in `server.json`; setup guide at `/mcp-server/`.
- **OpenAPI** description at `/v1/openapi.json`.
- **Open snapshot** for Hugging Face, Kaggle and Zenodo: `npm run export:snapshot` writes `exports/open-snapshot/` (current values, unconditionally reusable licenses only).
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
`/compare/{a}-vs-{b}/`, and allow cross-origin API calls. Live on Cloudflare Pages; a standby copy runs on Netlify,
and nightly off-site backups go to a GitLab mirror and Backblaze B2. See
[docs/disaster-recovery.md](docs/disaster-recovery.md) for what is backed up and how to switch hosts.

## Sources

- CIA World Factbook final edition via [factbook/factbook.json](https://github.com/factbook/factbook.json) (CC0).
- Country code crosswalk (GEC to ISO) from [datasets/country-codes](https://github.com/datasets/country-codes) (ODC PDDL), with manual fixes for Serbia, Kosovo, Svalbard, Jan Mayen, Gaza Strip, West Bank and US Pacific islands.

## Search and AI discovery

- Every page sets a canonical URL, description, Open Graph/Twitter card (`public/og.png`) and one schema.org `@graph` (Organization, WebSite, plus page nodes) from `src/layouts/Base.astro` and `src/lib/seo.js`.
- Country pages: Country/Place, Dataset (for Google Dataset Search), FAQPage from the "in brief" answers (`src/lib/answers.js`), and a Markdown copy at `/country/{id}.md`.
- Field and ranking pages: Dataset, ItemList and BreadcrumbList. `/data/` is the DataCatalog.
- `/sitemap.xml` is a sitemap index of `sitemap-{pages,countries,rankings,fields}.xml` (`src/lib/sitemaps.js`).
- `robots.txt` welcomes search and AI crawlers; `/llms.txt` lists the API and every Markdown page.
- IndexNow: `.github/workflows/indexnow.yml` pings Bing after each push to main (key file in `public/`).
- Google Analytics: set `GA_ID` in `src/lib/seo.js`. Visitors in the EEA, UK and Switzerland are not tracked with cookies (consent mode defaults to denied).

## License

- **Code** (everything outside `datasets/`, `data/`, `public/media/` and `media-review/`): [MIT](LICENSE).
- **Data** keeps the licence of its source. Every fact carries a `license_id`; the licences are listed in `data/licenses.json` and on [/sources/](https://diplomatica.io/sources/). Some sources are public domain or CC0, others need attribution (for example CC BY 4.0 or OGL v3), and `facts-cited` values are excluded from bulk exports.
- **Images** (flags, maps, photos) keep their Wikimedia Commons licences, credited on [/image-credits/](https://diplomatica.io/image-credits/).
- The **Diplomatica** name and logo are not covered by the MIT licence.
