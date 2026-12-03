#!/usr/bin/env node
// Builds bulk files (JSON Lines and CSV) of every observation for the paid tier.
// Refuses any row whose license is not commercial "yes" (share-alike, ask, no),
// so data like V-Dem can never end up in paid files.
//
// Usage: node scripts/export-bulk.mjs [out-dir]   (default: exports/bulk)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportable } from './lib/export.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'exports/bulk'));
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const licenses = new Map(read('data/licenses.json').map((l) => [l.id, l]));

const rows = [];
for (const d of fs.readdirSync(path.join(ROOT, 'datasets'), { withFileTypes: true }).filter((x) => x.isDirectory())) {
  const base = path.join('datasets', d.name);
  if (fs.existsSync(path.join(ROOT, base, 'observations.json'))) rows.push(...read(`${base}/observations.json`));
  const dir = path.join(ROOT, base, 'observations');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) rows.push(...read(`${base}/observations/${f}`));
}

const { kept, refused } = exportable(rows, licenses);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'observations.jsonl'), kept.map((r) => JSON.stringify(r)).join('\n') + '\n');
const cols = ['entity_id', 'field_key', 'value_num', 'value_text', 'unit', 'period', 'as_of', 'source_id', 'license_id', 'method', 'note', 'retrieved_at', 'release', 'url'];
const esc = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
fs.writeFileSync(path.join(OUT, 'observations.csv'), [cols.join(','), ...kept.map((r) => cols.map((c) => esc(c === 'value_text' ? r.value_text ?? (typeof r.value === 'object' ? null : r.value) : r[c])).join(','))].join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ built: new Date().toISOString(), rows: kept.length, refused_by_license: refused }, null, 2) + '\n');
console.log(`bulk export: ${kept.length} rows written to ${OUT}; refused ${JSON.stringify(refused)}`);
