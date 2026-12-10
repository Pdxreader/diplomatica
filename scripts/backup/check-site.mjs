#!/usr/bin/env node
// Checks that a folder holds a complete, servable copy of the built site.
// Used on fresh builds before they are backed up, and by the monthly test restore
// on a copy downloaded from backup storage.
//
//   node scripts/backup/check-site.mjs <dir> [--min-files 3000]
//
// Exits non-zero, listing every problem, if anything is missing or unreadable.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const minIdx = args.indexOf('--min-files');
const minFiles = minIdx >= 0 ? Number(args[minIdx + 1]) : 3000;
if (!dir) {
  console.error('Usage: check-site.mjs <dir> [--min-files N]');
  process.exit(2);
}

const problems = [];
const must = [
  'index.html',
  '404.html',
  '_redirects',
  '_headers',
  'robots.txt',
  'llms.txt',
  'sitemap.xml',
  'country/japan/index.html',
  'country/united-states/index.html',
  'country/japan.md',
  'rank/index.html',
  'teach/index.html',
  'v1/entities.json',
  'v1/fields.json',
  'v1/sources.json',
  'v1/licenses.json',
];
for (const rel of must) {
  const p = path.join(dir, rel);
  if (!fs.existsSync(p)) problems.push(`missing ${rel}`);
  else if (fs.statSync(p).size === 0) problems.push(`empty ${rel}`);
}

// Every JSON file in the API must parse.
let files = 0;
let jsonFiles = 0;
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else {
      files++;
      if (p.includes(`${path.sep}v1${path.sep}`) && p.endsWith('.json')) {
        jsonFiles++;
        try {
          JSON.parse(fs.readFileSync(p, 'utf8'));
        } catch (err) {
          problems.push(`bad JSON ${path.relative(dir, p)}: ${err.message}`);
        }
      }
    }
  }
};
if (fs.existsSync(dir)) walk(dir);
else problems.push(`folder ${dir} does not exist`);

if (files < minFiles) problems.push(`only ${files} files (expected at least ${minFiles})`);

const entitiesPath = path.join(dir, 'v1/entities.json');
if (fs.existsSync(entitiesPath)) {
  try {
    const body = JSON.parse(fs.readFileSync(entitiesPath, 'utf8'));
    const list = Array.isArray(body) ? body : body.data || body.entities || [];
    if (list.length < 200) problems.push(`v1/entities.json lists ${list.length} entities (expected 200+)`);
  } catch {
    /* reported above */
  }
}

const home = path.join(dir, 'index.html');
if (fs.existsSync(home) && !fs.readFileSync(home, 'utf8').includes('Diplomatica')) {
  problems.push('index.html does not mention Diplomatica');
}

if (problems.length) {
  console.error(`Site check FAILED for ${dir}:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`Site check passed for ${dir}: ${files} files, ${jsonFiles} API JSON files.`);
