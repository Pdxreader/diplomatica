---
name: seo-drift
description: Compare two builds of the Diplomatica site and list what changed for search engines (titles, descriptions, canonicals, noindex, h1s, structured data, share tags, hreflang, pages that vanished). Use before merging any change to a layout, component, template, src/lib or data import, or when search traffic drops.
---

# SEO drift

`npm run check:seo` says whether the build is valid. This says what is *different* from the
last good build, across every page in all 9 languages. It needs no network.

Work outside the repository (`/tmp`) so nothing here gets committed.

1. Build the branch and take a snapshot:

   ```sh
   npm run build
   node .claude/skills/seo-drift/scripts/seo-drift.mjs snapshot dist --out /tmp/after.json
   ```

2. Build the base in a separate worktree and snapshot it (each build takes about 3 minutes):

   ```sh
   git worktree add /tmp/seo-base origin/main
   ln -s "$PWD/node_modules" /tmp/seo-base/node_modules   # or npm ci there, if package-lock.json changed
   (cd /tmp/seo-base && npm run build)
   node .claude/skills/seo-drift/scripts/seo-drift.mjs snapshot /tmp/seo-base/dist --out /tmp/before.json
   ```

3. Compare, then remove the worktree with `git worktree remove --force /tmp/seo-base`:

   ```sh
   node .claude/skills/seo-drift/scripts/seo-drift.mjs compare /tmp/before.json /tmp/after.json
   ```

   `--examples 20` shows more pages per finding, `--json FILE` saves every finding.

## Reading the result

- **CRITICAL** (exit code 1): a page vanished, its canonical changed, it became noindex, or it
  lost its title, h1 or structured data. Explain each one from the diff or fix it. A page that
  is gone must redirect: check `dist/_redirects` and `functions/`.
- **WARNING**: titles, descriptions, structured data types, share tags or languages changed.
  Fine when the change meant to do that. The page count is the clue: a one-page edit that
  changes 5,000 titles is a template bug.
- **INFO**: counts only. Data refreshes change text and structured data values every day.
- A language missing from a finding that hits the others usually means the change was not
  made in every language version (see CLAUDE.md).

It does not measure speed or live status codes. For those, check the deployed page.
