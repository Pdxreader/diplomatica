#!/usr/bin/env node
// Writes dist/_redirects (Cloudflare Pages / Netlify format) after the Astro build,
// including 301s from old field keys (aliases) to current ones.
import fs from 'node:fs';
import path from 'node:path';
import { getAliasMap } from '../src/lib/data.js';

const STATIC = `# Let the API also answer without ".json", matching the spec's GET /v1/entities/{id}.
/v1/entities              /v1/entities.json                200
/v1/fields                /v1/fields.json                  200
/v1/sources               /v1/sources.json                 200
/v1/licenses              /v1/licenses.json                200
/v1/fields/:key/ranking   /v1/fields/:key/ranking.json     200
# Without ".json", one entity or field answers with a trailing slash. A rule without the
# slash ("/v1/entities/:id") would also match "/v1/entities/japan.json" (Cloudflare applies
# rewrites before static files) and send it to "japan.json.json", a 404. Per-id rules
# don't work either: Pages stops applying rewrites after about 100.
/v1/entities/:id/         /v1/entities/:id.json            200
/v1/fields/:key/          /v1/fields/:key.json             200
/rankings/*               /rank/                           301
# Crawlers request the API root with a slash; point it at the index (found in Search Console crawl stats).
/v1/                      /v1/index.json                   301
/v1                       /v1/index.json                   301
# The photo's file name follows its caption, which now uses the country's new name.
/media/photos/nauru-coral-pinnacles-on-the-shore-of-nauru.webp       /media/photos/nauru-coral-pinnacles-on-the-shore-of-naoero.webp       301
/media/photos/nauru-coral-pinnacles-on-the-shore-of-nauru-500.webp   /media/photos/nauru-coral-pinnacles-on-the-shore-of-naoero-500.webp   301
`;

function build() {
  const aliases = [...getAliasMap()].flatMap(([old, key]) => [
    `/field/${old}/   /field/${key}/   301`,
    `/rank/${old}/   /rank/${key}/   301`,
    `/v1/fields/${old}.json   /v1/fields/${key}.json   301`,
    `/v1/fields/${old}/ranking.json   /v1/fields/${key}/ranking.json   301`,
  ]);
  // Specific alias rules must come before the generic :key rewrites.
  const body = (aliases.length ? `# Renamed field keys\n${aliases.join('\n')}\n\n` : '') + STATIC;
  fs.writeFileSync(path.join(process.cwd(), 'dist/_redirects'), body);
  console.log(`dist/_redirects written (${aliases.length / 4} renamed keys)`);
}

build();
