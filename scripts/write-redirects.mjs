#!/usr/bin/env node
// Writes dist/_redirects (Cloudflare Pages / Netlify format) after the Astro build,
// including 301s from old field keys (aliases) to current ones.
import fs from 'node:fs';
import path from 'node:path';
import { getAliasMap, getEntities, getFields } from '../src/lib/data.js';

const STATIC = `# Let the API also answer without ".json", matching the spec's GET /v1/entities/{id}.
/v1/entities              /v1/entities.json                200
/v1/fields                /v1/fields.json                  200
/v1/sources               /v1/sources.json                 200
/v1/licenses              /v1/licenses.json                200
/v1/fields/:key/ranking   /v1/fields/:key/ranking.json     200
/compare/*                /compare/                        200
/rankings/*               /rank/                           301
`;

function build() {
  const aliases = [...getAliasMap()].flatMap(([old, key]) => [
    `/field/${old}/   /field/${key}/   301`,
    `/rank/${old}/   /rank/${key}/   301`,
    `/v1/fields/${old}.json   /v1/fields/${key}.json   301`,
    `/v1/fields/${old}/ranking.json   /v1/fields/${key}/ranking.json   301`,
  ]);
  // One exact rule per entity and field for the extensionless API URLs. A placeholder rule
  // like "/v1/entities/:id" would also match "/v1/entities/japan.json" (Cloudflare applies
  // rewrites before static files) and send it to "japan.json.json", a 404.
  const exact = [
    ...getEntities().map((e) => `/v1/entities/${e.id}   /v1/entities/${e.id}.json   200`),
    ...getFields().filter((f) => f.tier !== 'premium').map((f) => `/v1/fields/${f.key}   /v1/fields/${f.key}.json   200`),
  ];
  // Specific alias rules must come before the generic :key rewrites.
  const body = (aliases.length ? `# Renamed field keys\n${aliases.join('\n')}\n\n` : '') + STATIC + `\n# Extensionless API URLs\n${exact.join('\n')}\n`;
  fs.writeFileSync(path.join(process.cwd(), 'dist/_redirects'), body);
  console.log(`dist/_redirects written (${aliases.length / 4} renamed keys)`);
}

build();
