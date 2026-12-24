#!/usr/bin/env node
// Factbook history add-on: every CIA World Factbook edition from 1990 to 2025, one row per
// place, edition and field, from the structured archive by MilkMp
// (github.com/MilkMp/CIA-World-Factbooks-Archive-1990-2025). The Factbook text is a US
// government work in the public domain; the archive's parsing is released under CC0 (README)
// and MIT (LICENSE file), both of which allow resale. The MIT notice goes into LICENSES.md.
//
// Reads a local clone when FACTBOOK_ARCHIVE_DIR is set, otherwise downloads the pinned commit
// from raw.githubusercontent.com. Writes exports/raw/factbook-history/rows-<year>.jsonl.gz and meta.json.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { RAW, entities, download, writeRaw } from './common.mjs';

export const ARCHIVE_COMMIT = 'c9562766d6aa530428b34674170012b9d38bde27';
const BASE = `https://raw.githubusercontent.com/MilkMp/CIA-World-Factbooks-Archive-1990-2025/${ARCHIVE_COMMIT}/data`;
export const FIRST = 1990, LAST = 2025;

// Splits the VALUES tuples of a SQL Server INSERT dump into arrays of numbers, strings and nulls.
// Strings are N'...' with '' for a quote; tuples may span lines.
export function* sqlTuples(sql) {
  const n = sql.length;
  let i = sql.indexOf('VALUES');
  if (i < 0) return;
  i += 6;
  while (i < n) {
    while (i < n && sql[i] !== '(') { if (sql.startsWith('INSERT INTO', i)) { i = sql.indexOf('VALUES', i); if (i < 0) return; i += 6; } else i++; }
    if (i >= n) return;
    i++;
    const row = [];
    for (;;) {
      while (sql[i] === ' ' || sql[i] === '\n' || sql[i] === '\r' || sql[i] === '\t') i++;
      if (sql[i] === 'N' && sql[i + 1] === "'") i++;
      if (sql[i] === "'") {
        let s = '';
        i++;
        for (;;) {
          const j = sql.indexOf("'", i);
          if (j < 0) throw new Error('unterminated string');
          s += sql.slice(i, j);
          if (sql[j + 1] === "'") { s += "'"; i = j + 2; } else { i = j + 1; break; }
        }
        row.push(s);
      } else {
        let j = i;
        while (j < n && sql[j] !== ',' && sql[j] !== ')') j++;
        const tok = sql.slice(i, j).trim();
        row.push(tok === 'NULL' ? null : Number(tok));
        i = j;
      }
      while (sql[i] === ' ') i++;
      if (sql[i] === ',') { i++; continue; }
      if (sql[i] === ')') { i++; break; }
      throw new Error(`unexpected ${JSON.stringify(sql.slice(i, i + 20))}`);
    }
    yield row;
  }
}

async function readFile(rel) {
  const dir = process.env.FACTBOOK_ARCHIVE_DIR;
  const buf = dir ? fs.readFileSync(path.join(dir, 'data', rel)) : await download(`${BASE}/${rel}`);
  return (rel.endsWith('.gz') ? zlib.gunzipSync(buf) : buf).toString('utf8');
}

// The Factbook's own two-letter codes (GEC) match our entities' gec field.
export function entityByGec(list = entities) {
  return new Map(list.filter((e) => e.gec).map((e) => [e.gec.toUpperCase(), e.id]));
}

export async function main() {
  const byGec = entityByGec();
  const master = new Map();
  for (const [id, code] of sqlTuples(await readFile('master_countries.sql'))) master.set(id, code);
  const country = new Map(); // CountryID -> { entity_id, code, year }
  for (const [cid, year, , , , mid] of sqlTuples(await readFile('countries.sql'))) {
    const code = master.get(mid);
    country.set(cid, { entity_id: code ? byGec.get(code.toUpperCase()) ?? null : null, code, year });
  }
  const category = new Map();
  for (const [catId, , title] of sqlTuples(await readFile('categories.sql'))) category.set(catId, title);
  const canon = new Map(), noise = new Set();
  for (const [, original, canonical, , consolidated, isNoise] of sqlTuples(await readFile('field_name_mappings.sql'))) {
    if (isNoise) noise.add(original); else canon.set(original, consolidated || canonical);
  }

  fs.mkdirSync(path.join(RAW, 'factbook-history'), { recursive: true });
  const stats = { rows: 0, skipped_noise: 0, unmatched: 0, places: new Set(), editions: new Set(), fields: new Set() };
  for (let y = FIRST; y <= LAST; y++) {
    const sql = await readFile(`fields/country_fields_${y}.sql.gz`);
    const lines = [];
    for (const [fieldId, catId, cid, name, content] of sqlTuples(sql)) {
      if (noise.has(name)) { stats.skipped_noise++; continue; }
      const c = country.get(cid);
      if (!c?.entity_id) { stats.unmatched++; continue; }
      const field = canon.get(name) ?? name;
      const row = { row_id: `fb${c.year}-${fieldId}`, entity_id: c.entity_id, cia_code: c.code?.toLowerCase() ?? null, edition: c.year, category: category.get(catId) ?? null, field, field_original: name, content: String(content ?? '').trim(), source_id: 'cia-factbook-archive', license_id: 'public-domain-us-gov' };
      if (!row.content) continue;
      lines.push(JSON.stringify(row));
      stats.rows++; stats.places.add(c.entity_id); stats.editions.add(c.year); stats.fields.add(field);
    }
    fs.writeFileSync(path.join(RAW, 'factbook-history', `rows-${y}.jsonl.gz`), zlib.gzipSync(lines.join('\n') + '\n'));
    console.log(`factbook ${y}: ${stats.rows} rows so far`);
  }
  const meta = { retrieved_at: new Date().toISOString().slice(0, 10), archive_commit: ARCHIVE_COMMIT, rows: stats.rows, places: stats.places.size, editions: stats.editions.size, fields: stats.fields.size, years: [Math.min(...stats.editions), Math.max(...stats.editions)], skipped_noise: stats.skipped_noise, unmatched: stats.unmatched };
  writeRaw('factbook-history', 'meta.json', meta);
  console.log('factbook history:', JSON.stringify(meta));
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
