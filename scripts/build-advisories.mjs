#!/usr/bin/env node
// Travel advisory history and the cross-government consensus level.
//
// Reads the latest advisory per place from the nine issuer datasets (US, UK, Canada,
// Japan, Netherlands, New Zealand, Ireland, France, Taiwan), puts each on one 1-4 scale (src/lib/advisory-scale.js), then:
//   - appends to data/advisories/history/{id}.json (the advisory_snapshot table): a new
//     row only when an issuer's level, its regional flag or its issue date changes, so the
//     file is compact and doubles as the change log. Never rewrites old rows.
//   - writes datasets/advisory-consensus/observations/{id}.json: travel.advisory_consensus,
//     the median level across governments, with the highest level and the count.
//
//   npm run build:advisories              (the Travel advisories workflow runs it daily)
//   npm run build:advisories -- --backfill (replays git history of the issuer datasets first)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ISSUERS, snapshotOf, consensusOf, LEVEL_TEXT } from '../src/lib/advisory-scale.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HIST = path.join(ROOT, 'data/advisories/history');
const TODAY = process.env.RETRIEVED_AT || new Date().toISOString().slice(0, 10);
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const entities = readJson(path.join(ROOT, 'data/entities.json'));
const ids = new Set(entities.map((e) => e.id));

// issuer -> Map(entity -> latest row), from the working tree or from a git commit.
function readIssuers(commit) {
  const out = new Map();
  for (const iss of ISSUERS) {
    const rel = `datasets/${iss.source}/observations`;
    const m = new Map();
    let files = [];
    if (commit) {
      try { files = execFileSync('git', ['ls-tree', '--name-only', `${commit}:${rel}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter((f) => f.endsWith('.json')); } catch { files = []; }
    } else if (fs.existsSync(path.join(ROOT, rel))) files = fs.readdirSync(path.join(ROOT, rel)).filter((f) => f.endsWith('.json'));
    for (const f of files) {
      const rows = commit ? JSON.parse(execFileSync('git', ['show', `${commit}:${rel}/${f}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 << 20 })) : readJson(path.join(ROOT, rel, f));
      const row = rows.find((r) => r.field_key === iss.field);
      if (row && ids.has(row.entity_id)) m.set(row.entity_id, row);
    }
    out.set(iss.id, m);
  }
  return out;
}

const loadHistory = (id) => { const f = path.join(HIST, `${id}.json`); return fs.existsSync(f) ? readJson(f) : { entity_id: id, snapshots: [] }; };
const same = (a, b) => a && a.level_norm === b.level_norm && a.regional === b.regional && a.issued_at === b.issued_at;

// Appends changed snapshots; returns the number of new rows.
function append(histories, issuers, retrievedAt) {
  let added = 0;
  for (const iss of ISSUERS) {
    for (const [id, row] of issuers.get(iss.id)) {
      if (!histories.has(id)) histories.set(id, loadHistory(id));
      const h = histories.get(id);
      const snap = snapshotOf(iss, row, retrievedAt);
      const last = [...h.snapshots].reverse().find((s) => s.issuer === iss.id);
      if (same(last, snap)) continue;
      h.snapshots.push(snap);
      added++;
    }
  }
  return added;
}

const histories = new Map();
fs.mkdirSync(HIST, { recursive: true });
for (const f of fs.readdirSync(HIST).filter((x) => x.endsWith('.json'))) histories.set(f.slice(0, -5), readJson(path.join(HIST, f)));

if (process.argv.includes('--backfill')) {
  const paths = ISSUERS.map((i) => `datasets/${i.source}`);
  const log = execFileSync('git', ['log', '--reverse', '--format=%H %cs', '--since=2026-12-07', '--', ...paths], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  for (const line of log) {
    const [commit, date] = line.split(' ');
    const n = append(histories, readIssuers(commit), date);
    console.log(`backfill ${commit.slice(0, 7)} ${date}: ${n} snapshots`);
  }
}
const added = append(histories, readIssuers(null), TODAY);
for (const [id, h] of histories) {
  h.snapshots.sort((a, b) => a.retrieved_at.localeCompare(b.retrieved_at) || a.issuer.localeCompare(b.issuer));
  fs.writeFileSync(path.join(HIST, `${id}.json`), `{\n "entity_id": ${JSON.stringify(id)},\n "snapshots": [\n${h.snapshots.map((s) => `  ${JSON.stringify(s)}`).join(',\n')}\n ]\n}\n`);
}

// Consensus rows from the latest snapshot per issuer.
const consDir = path.join(ROOT, 'datasets/advisory-consensus/observations');
fs.mkdirSync(consDir, { recursive: true });
const keep = new Set();
let written = 0;
for (const [id, h] of histories) {
  const latest = new Map();
  for (const s of h.snapshots) latest.set(s.issuer, s);
  const c = consensusOf([...latest.values()]);
  if (!c) continue;
  const file = path.join(consDir, `${id}.json`);
  keep.add(`${id}.json`);
  const old = fs.existsSync(file) ? readJson(file)[0] : null;
  const value = { text: c.text };
  if (old && old.value_num === c.median && old.value?.text === c.text) continue;
  fs.writeFileSync(file, JSON.stringify([{
    entity_id: id, field_key: 'travel.advisory_consensus', period: c.latest, as_of: c.latest, source_id: 'advisory-consensus', license_id: 'cc-by-4.0', method: 'derived', retrieved_at: TODAY,
    value, value_num: c.median, unit: 'level (1-4)',
    note: `Median of ${c.count} government travel advisories on one scale: 1 ${LEVEL_TEXT[1].toLowerCase()}, 2 ${LEVEL_TEXT[2].toLowerCase()}, 3 ${LEVEL_TEXT[3].toLowerCase()}, 4 ${LEVEL_TEXT[4].toLowerCase()}. Each government's level is the highest it gives any part of the country where its feed says so. Sources: ${c.issuers.join(', ')}.`,
    release: `Diplomatica comparison of ${c.issuers.join(', ')} travel advisories`, url: `https://diplomatica.io/travel-advisories/`,
  }], null, 1) + '\n');
  written++;
}
for (const f of fs.readdirSync(consDir)) if (f.endsWith('.json') && !keep.has(f)) fs.rmSync(path.join(consDir, f));
console.log(`advisory history: ${histories.size} places, ${added} new snapshots; consensus: ${keep.size} places, ${written} changed`);
