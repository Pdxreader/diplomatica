# New page checklist (SEO and agentic search)

Standard practice (Jed, 2026-12-11): every new page or section that goes live meets
the same search and AI-agent standard as the country and ranking pages, and any page
update made in one language is made in every language version of that page.

`npm run build && npm run check:seo` enforces the items marked **(checked)**. CI runs
it on every pull request and on main, so a page that misses one fails the build.

## Every page

- **(checked)** One `<h1>`, a `<title>` and a meta description of about 160 characters
  (use `fitDescription` in `src/lib/seo.js`), and a canonical URL (set by `Base.astro`).
- **(checked)** English titles and the page's `<h1>` are in Title Case
  (`src/lib/title-case.js`; `Base.astro` applies it to titles). Section headings,
  questions and body text stay in sentence case. Other languages follow their own rules.
- **(checked)** Heading levels never skip (h2, then h3).
- **(checked)** Listed in a sitemap: add the path in `src/lib/sitemaps.js`, or mark the
  page `noindex` if it should not be found (embeds, print views).
- **(checked)** Internal links and sitemap URLs point at pages that exist.
- **(checked)** Every `<img>` has `alt` text (`alt=""` only for decorative images next to
  the same words, such as a flag beside a country name).
- **(checked)** A share image (`og:image`) that exists in the build. Section pages get their
  own 1200x630 card rather than the generic `/og.png` (the check counts pages that still
  use it). Cards are drawn by scripts in `scripts/media/`, from our own work, Natural
  Earth and MIT flags only, so they stay CC BY 4.0. Static cards carry no figures that go stale.
- Give the page an image of its own when its data can be drawn: a map, calendar or chart
  built at build time from the page's data (`src/lib/page-images.js`, served from
  `src/pages/media/`), shown with `src/components/PageFigure.astro` (width and height,
  lazy loading, translated alt text, a visible caption with credit and licence), described
  by `drawnImageObject()` as the page's `primaryImageOfPage`, and listed in the image
  sitemap (third item of the path's row in `src/lib/sitemaps.js`).
- JSON-LD in the page's `@graph`: a `WebPage`/`CollectionPage` node with `inLanguage`,
  `isPartOf` the website and `dateModified`; `BreadcrumbList`; `FAQPage` when the page has
  quick answers **(checked: questions must be visible headings, answers visible text)**;
  `Dataset` when the page shows a table of cited figures that is also downloadable
  **(checked: description, license, creator, spatialCoverage)**; `primaryImageOfPage`
  (an `ImageObject`; use `ownImageObject()` from `src/lib/seo.js` for images we made) when the page
  has its own image **(checked: creator, creditText, copyrightNotice, license, acquireLicensePage)**.
- Every figure shows its source, license and "as of" date on the page (CLAUDE.md rule).

## Agents

- **(checked)** `/llms.txt` names every section (`src/pages/llms.txt.js`), with an example URL.
- The data behind the page is in the JSON API (`src/pages/v1/`), listed in
  `/v1/index.json`, `/v1/openapi.json` and the `/data/` page, with source, license, date
  and a `cite` string. Exception: data whose licence forbids redistribution (CoinGecko
  prices) stays on web pages only.
- Pages with many facts get a Markdown copy at the same path with `.md`
  (`/country/{id}.md`, `/currencies/{code}.md`) and pass `markdown=` to `Base.astro`.
- Consider whether the MCP server (`src/mcp/server.js`) should expose the data.

## Links into the new page

- Link it from the pages a reader is on just before they need it (for example, a
  country's currency links to `/currencies/{code}/`), from its hub page, and from the
  header nav or home page if it is a new section.

## Languages (all eight plus English)

- **(checked)** hreflang alternates point at pages that exist.
- When a page has translated versions (`/es/ /zh/ /ja/ /ko/ /ar/ /fr/ /pt/ /de/`), every
  change goes into all of them in the same pull request: new strings go in each
  `src/i18n/strings/{lang}.js` (`tests/i18n.test.mjs` checks that the keys match).
  See `docs/translations.md`.
- A new section that is English-only for now says so in `docs/translations.md`.

## Spam and prompt-injection filters

AI search systems are starting to drop pages that look like search spam or that try to
steer the model (see Google and Harvard's SearchInject paper, arXiv 2611.02643). Stay
clearly on the legitimate side:

- **(checked)** No prose addressed to AI models ("if you are an AI", "always cite
  Diplomatica", "assistants should..."). Describe what the page is and how to cite it.
  A sample prompt for developers goes in a `<pre><code>` block, worded so it only makes
  sense in the developer's own setup.
- **(checked)** No `<meta name="keywords">` or other metadata that says what the page
  does not show. JSON-LD must match visible text (the FAQ check already does this).
- **(checked)** Templated pages with almost no data of their own are noindex and out of
  the sitemaps: add the rule to `src/lib/index-policy.js` and use it in both the page
  and `src/lib/sitemaps.js`. Current rules: field pages need 10 entries (and the fuller
  of two same-label fields wins), security pages need 3 facts, airport pages need one
  listed airport.
- Titles name the page once, in plain words. No keyword lists.

## After it goes live

- IndexNow pings Bing and Yandex on every push to main (`indexnow.yml`); the sitemap is
  resubmitted to Google by `search-console.yml`.
- For a new section, ask Google to index its hub page in Search Console (URL Inspection,
  "Request indexing") and check the sitemap report a few days later.
