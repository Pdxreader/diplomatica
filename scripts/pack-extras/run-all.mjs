#!/usr/bin/env node
// Fetches every add-on of the Country Data Pack into exports/raw/ (git-ignored), then writes
// data/pack-extras-summary.json: row counts, places and years per add-on, no names. The
// summary is committed so /bulk-data-license/ can show real numbers; the data is not.
// A fetcher that fails keeps its last raw file (if any) and the run goes on.
//
//   npm run fetch:pack-extras   (in the cloud container: NODE_USE_ENV_PROXY=1)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, readRaw } from './common.mjs';

const FETCHERS = ['sanctions', 'conflict-events', 'arms-sales', 'foreign-aid', 'ports', 'factbook-history', 'minerals', 'companies', 'country-scores', 'internet-speeds'];
const only = process.argv.slice(2);
for (const f of FETCHERS) {
  if (only.length && !only.includes(f)) continue;
  const r = spawnSync(process.execPath, [...(f === 'companies' ? ['--max-old-space-size=11000'] : []), path.join(ROOT, 'scripts/pack-extras', `${f}.mjs`)], { stdio: 'inherit', env: process.env });
  if (r.status !== 0) console.error(`${f}: failed (exit ${r.status}); keeping any earlier download`);
}

const span = (rows, key) => { const ys = rows.map((r) => Number(String(r[key] ?? '').slice(0, 4))).filter((y) => y > 1900); return ys.length ? ys.reduce(([lo, hi], y) => [Math.min(lo, y), Math.max(hi, y)], [Infinity, -Infinity]) : null; };
const places = (rows) => new Set(rows.flatMap((r) => String(r.entity_id ?? r.countries ?? '').split(';')).filter(Boolean)).size;
// Start from the last summary, so fetching one add-on on a fresh machine keeps the other counts.
const SUMMARY = path.join(ROOT, 'data/pack-extras-summary.json');
const s = fs.existsSync(SUMMARY) ? JSON.parse(fs.readFileSync(SUMMARY, 'utf8')).addons : {};
const add = (id, file, f) => { const d = readRaw(id, file); if (d) s[id] = { retrieved_at: d.retrieved_at ?? null, ...f(d.rows) }; };
add('sanctions', 'entries.json', (rows) => ({ rows: rows.length, places: places(rows), vessels: rows.filter((r) => r.type === 'vessel').length, aircraft: rows.filter((r) => r.type === 'aircraft').length, lists: new Set(rows.map((r) => r.list)).size }));
add('conflict-events', 'events.json', (rows) => ({ rows: rows.length, places: places(rows), years: span(rows, 'year') }));
add('arms-sales', 'notices.json', (rows) => ({ rows: rows.length, places: places(rows), years: span(rows, 'published') }));
add('foreign-aid', 'aid-by-country.json', (rows) => ({ rows: rows.length, places: places(rows), years: span(rows, 'fiscal_year') }));
add('ports', 'ports.json', (rows) => ({ rows: rows.length, places: places(rows) }));
const fb = readRaw('factbook-history', 'meta.json');
if (fb) s['factbook-history'] = { retrieved_at: fb.retrieved_at, rows: fb.rows, places: fb.places, editions: fb.editions, fields: fb.fields, years: fb.years };
add('minerals', 'minerals.json', (rows) => ({ rows: rows.length, places: places(rows), minerals: new Set(rows.map((r) => r.commodity)).size, years: span(rows, 'year') }));
const co = readRaw('companies', 'meta.json');
if (co) s.companies = { retrieved_at: co.retrieved_at, as_of: co.as_of, rows: co.rows, places: co.places, relationships: co.relationships };
add('country-scores', 'scores.json', (rows) => ({ rows: rows.length, places: places(rows), indexes: new Set(rows.map((r) => r.index_name)).size, years: span(rows, 'year') }));
add('internet-speeds', 'speeds.json', (rows) => ({ rows: rows.length, places: places(rows), years: span(rows, 'month') }));
fs.writeFileSync(SUMMARY, JSON.stringify({ note: 'Counts only, written by npm run fetch:pack-extras. The add-on data itself is sold in the Country Data Pack and not published.', built: new Date().toISOString().slice(0, 10), addons: s }, null, 2) + '\n');
console.log('pack extras summary:', JSON.stringify(s));
