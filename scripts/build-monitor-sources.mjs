// Records when each source dataset was added to datasets/, for the World Monitor's
// "New source" entries. Reads git history (the commit that first added
// datasets/<id>/source.json) and writes data/monitor/new-sources.json.
//
// The sources in the first commit that added any source.json are the site's starting set,
// not news, so they are left out. Needs the full history (fetch-depth: 0); in a shallow
// clone it changes nothing. Safe to re-run: the file is rebuilt from history each time.
//
//   node scripts/build-monitor-sources.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'data/monitor/new-sources.json');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();

if (git('rev-parse', '--is-shallow-repository') === 'true') {
  console.log('Shallow clone: new-sources.json left as it is.');
  process.exit(0);
}

// Oldest first: "@@<date> <commit>" lines, each followed by the source.json files it added.
const log = git('log', '--first-parent', '--diff-filter=A', '--reverse', '--format=@@%cs %h', '--name-only', '--', 'datasets/*/source.json');
const added = [];
let current = null;
for (const line of log.split('\n')) {
  if (line.startsWith('@@')) { const [date, commit] = line.slice(2).split(' '); current = { date, commit, ids: [] }; added.push(current); continue; }
  const m = line.match(/^datasets\/([^/]+)\/source\.json$/);
  if (m && current) current.ids.push(m[1]);
}
const seen = new Set(added[0]?.ids ?? []);
const rows = [];
for (const a of added.slice(1)) {
  for (const id of a.ids) {
    if (seen.has(id) || !fs.existsSync(path.join(ROOT, 'datasets', id, 'source.json'))) continue;
    seen.add(id);
    rows.push({ source_id: id, date: a.date, commit: a.commit });
  }
}
rows.sort((x, y) => y.date.localeCompare(x.date) || x.source_id.localeCompare(y.source_id));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ note: 'Built by scripts/build-monitor-sources.mjs from git history: when each source dataset was added (the starting set is left out).', data: rows }, null, 1) + '\n');
console.log(`${rows.length} new source(s) after the starting set.`);
