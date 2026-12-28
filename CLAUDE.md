# Diplomatica Factbook

- Data model follows the data scope spec Part 4 (entity, field, observation, source, license; pages read the current_value view in `src/lib/data.js`). Keep that shape.
- Field keys are `category.field_name` and never change once published. Add new keys, don't rename.
- Every fact shown or served must carry source, license and period. Don't add values without a `source.json`.
- New data goes in `datasets/<source-id>/` (see `datasets/README.md`); run `npm test` after.
- Ask the owner before anything that costs money or goes live (hosting, DNS, paid APIs).
- Every new page meets the SEO and agent standard in `docs/new-page-checklist.md` before it goes live; `npm run check:seo` enforces most of it.
- Every page and content change that goes live is optimized for search and agentic search, images included: a relevant data-driven or openly licensed image with a descriptive file name, translated alt text, set size, lazy loading, ImageObject credits and an image sitemap entry (checklist section "Images").
- A change to a page that has translations goes into every language version (`/es/ /zh/ /ja/ /ko/ /ar/ /fr/ /pt/ /de/`) in the same PR.
- English page titles and `<h1>`s use Title Case (`src/lib/title-case.js`); section headings and questions use sentence case.
- Project skills live in `.claude/skills/` (list and sources in its README). Run `scan-skill` before adding a third-party one, and `seo-drift` before merging a change to a template, layout or `src/lib`.
