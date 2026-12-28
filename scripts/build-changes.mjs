// Builds the change log: every time a value shown on a country page changed, with the
// previous value, the new value, the date and both sources. Written to
// data/changes/{entity}.json (newest first) and read by country pages, the freshness
// page and the API.
//
// The refresh scripts replace observation files, so the history of what the site showed
// lives in git. This script rebuilds the current_value view at successive commits and
// records the differences. It is safe to run any number of times: entries are keyed by
// entity, field, previous value and new value, so a change is recorded once.
//
//   node scripts/build-changes.mjs              catch up from data/changes/meta.json `through` to HEAD,
//                                               then compare HEAD with uncommitted dataset changes
//   node scripts/build-changes.mjs --worktree   only compare HEAD with uncommitted dataset changes
//                                               (refresh workflows run this before they commit)
//   node scripts/build-changes.mjs --backfill   rebuild from the first commit that touched datasets/
//
// What counts: a field whose shown value changed (a new period with a different figure, a
// revision of the same period, or a fresher source replacing an older one). New fields,
// removed fields, reworded leader titles and long texts are not logged; see SKIP below.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { sameLeaders } from './lib/leader-rows.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'data/changes');
const META = path.join(OUT, 'meta.json');
const SNAPSHOT = path.join(ROOT, 'scripts/lib/current-snapshot.mjs');
const args = new Set(process.argv.slice(2));

// Fields that change shape every year or are long Factbook texts, not figures people track.
const SKIP = new Set(['government.executive_branch', 'travel.public_holidays', 'travel.time_zones']);
const MAX_VALUE_CHARS = 400;

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const readJson = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d);

function snapshotAt(rev, datasets = ['datasets']) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dipl-snap-'));
  try {
    const paths = [...datasets, 'data/entities.json', 'data/licenses.json'];
    if (rev === 'WORKTREE') {
      for (const p of paths) fs.cpSync(path.join(ROOT, p), path.join(dir, p), { recursive: true });
    } else {
      const tar = path.join(dir, 'x.tar');
      execFileSync('git', ['archive', '-o', tar, rev, ...paths], { cwd: ROOT });
      execFileSync('tar', ['-xf', tar, '-C', dir]);
      fs.rmSync(tar);
    }
    // Each snapshot runs in its own process so data.js reads this tree, not the last one.
    return JSON.parse(execFileSync(process.execPath, [SNAPSHOT], { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 29 }));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const round = (n) => Number(n.toPrecision(6));
const fingerprint = (r) => (r.value_num != null ? `n:${round(r.value_num)}` : `v:${JSON.stringify(r.value)}`);
const periodKey = (p) => (p ? String(p).slice(-10) : '');

function kindOf(prev, next) {
  if (prev.source_id !== next.source_id && periodKey(prev.period) === periodKey(next.period)) return 'source';
  if (periodKey(next.period) > periodKey(prev.period)) return 'new_period';
  if (periodKey(next.period) === periodKey(prev.period)) return 'revised';
  return 'source';
}

function diff(a, b, date, commit) {
  const out = [];
  for (const [id, fields] of Object.entries(b)) {
    const before = a[id];
    if (!before) continue;
    for (const [k, next] of Object.entries(fields)) {
      const prev = before[k];
      if (!prev || SKIP.has(k)) continue;
      const fa = fingerprint(prev), fb = fingerprint(next);
      if (fa === fb) continue;
      if (k === 'government.leaders' && sameLeaders(prev, next)) continue;
      if (fa.length > MAX_VALUE_CHARS || fb.length > MAX_VALUE_CHARS) continue;
      out.push({ date, entity_id: id, field_key: k, kind: kindOf(prev, next), prev, next, ...(commit ? { commit } : {}) });
    }
  }
  return out;
}

const keyOf = (c) => `${c.entity_id}|${c.field_key}|${fingerprint(c.prev)}|${fingerprint(c.next)}|${c.prev.period}|${c.next.period}`;

// ---- Load what is already recorded ----
const meta = args.has('--backfill') ? {} : readJson(META, {});
const ledger = new Map();
if (!args.has('--backfill') && fs.existsSync(OUT)) {
  for (const f of fs.readdirSync(OUT).filter((x) => x.endsWith('.json') && x !== 'meta.json')) {
    for (const c of readJson(path.join(OUT, f), [])) ledger.set(keyOf(c), c);
  }
}
const before = ledger.size;
const add = (list) => { for (const c of list) if (!ledger.has(keyOf(c))) ledger.set(keyOf(c), c); };

// ---- Committed history ----
const head = git('rev-parse', 'HEAD');
let through = meta.through;
if (!args.has('--worktree')) {
  let revs;
  if (through) {
    try { git('cat-file', '-e', `${through}^{commit}`); } catch { console.error(`meta.through ${through} is not in this clone; fetch full history (fetch-depth: 0).`); process.exit(1); }
    revs = git('rev-list', '--first-parent', '--reverse', `${through}..HEAD`, '--', 'datasets').split('\n').filter(Boolean);
  } else {
    const all = git('rev-list', '--first-parent', '--reverse', 'HEAD', '--', 'datasets').split('\n').filter(Boolean);
    through = all.shift();
    revs = all;
  }
  let prev = null;
  if (!meta.through) {
    // The first commit already mixed fresh sources into the final Factbook. Its baseline is
    // the Factbook alone, which is what every page showed before those sources were added.
    prev = snapshotAt(through, ['datasets/cia-factbook']);
    const found = diff(prev, snapshotAt(through), git('show', '-s', '--format=%cs', through), through.slice(0, 7));
    console.log(`  ${through.slice(0, 7)} (first commit, against the final Factbook): ${found.length} change(s)`);
    add(found);
  }
  if (revs.length) {
    console.log(`Comparing ${revs.length} commit(s) after ${through.slice(0, 7)}.`);
    prev = snapshotAt(through);
    for (const rev of revs) {
      const next = snapshotAt(rev);
      const date = git('show', '-s', '--format=%cs', rev);
      const found = diff(prev, next, date, rev.slice(0, 7));
      console.log(`  ${rev.slice(0, 7)} ${date}: ${found.length} change(s)`);
      add(found);
      prev = next;
    }
  }
  through = head;
}

// ---- Uncommitted dataset changes (a refresh that is about to be committed) ----
if (git('status', '--porcelain', '--', 'datasets', 'data/entities.json')) {
  const found = diff(snapshotAt('HEAD'), snapshotAt('WORKTREE'), new Date().toISOString().slice(0, 10), null);
  console.log(`Uncommitted dataset changes: ${found.length} change(s)`);
  add(found);
}

// ---- Write ----
const byEntity = new Map();
for (const c of ledger.values()) {
  if (!byEntity.has(c.entity_id)) byEntity.set(c.entity_id, []);
  byEntity.get(c.entity_id).push(c);
}
if (args.has('--backfill') && fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, f));
fs.mkdirSync(OUT, { recursive: true });
for (const [id, list] of byEntity) {
  list.sort((x, y) => y.date.localeCompare(x.date) || x.field_key.localeCompare(y.field_key));
  fs.writeFileSync(path.join(OUT, `${id}.json`), `${JSON.stringify(list, null, 1)}\n`);
}
const newMeta = { through, entries: ledger.size, note: 'Built by scripts/build-changes.mjs from git history of datasets/. `through` is the last commit compared.' };
if (JSON.stringify(newMeta) !== JSON.stringify(meta)) fs.writeFileSync(META, `${JSON.stringify(newMeta, null, 1)}\n`);
console.log(`Change log: ${ledger.size} entries (${ledger.size - before} new) in ${byEntity.size} places.`);
