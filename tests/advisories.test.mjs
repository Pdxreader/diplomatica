// Travel advisories: the one 1-4 scale, the consensus rule, change detection, the history
// files and the history API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ISSUER, ISSUERS, consensusOf, changesOf } from '../src/lib/advisory-scale.js';
import { createAdvisories } from '../src/api/advisories.js';
import { advisoryStrings, advisoryLangs } from '../src/i18n/advisories.js';

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const DIST = path.join(process.cwd(), 'dist');
const built = fs.existsSync(path.join(DIST, 'v1/advisories/changes.json'));
const snap = (issuer, level_norm, extra = {}) => ({ issuer, level_norm, level_native: level_norm, regional: false, issued_at: '2026-12-01', retrieved_at: '2026-12-01', ...extra });

test('each issuer maps onto the 1-4 scale', () => {
  assert.deepEqual([1, 2, 3, 4].map(ISSUER.us.norm), [1, 2, 3, 4]);
  assert.deepEqual([0, 2, 3, 4].map(ISSUER.uk.norm), [1, 2, 3, 4]);
  assert.deepEqual([0, 1, 2, 3].map(ISSUER.ca.norm), [1, 2, 3, 4]);
  assert.deepEqual([0, 1, 2, 3, 4].map(ISSUER.jp.norm), [1, 2, 3, 4, 4]);
  assert.deepEqual([1, 2, 3, 4].map(ISSUER.nl.norm), [1, 2, 3, 4]);
  assert.deepEqual([0, 1, 2, 3, 4].map(ISSUER.nz.norm), [1, 1, 2, 3, 4]);
  assert.deepEqual([1, 2, 3, 4].map(ISSUER.fr.norm), [1, 2, 3, 4]);
  assert.deepEqual([0, 1, 2, 3, 4].map(ISSUER.tw.norm), [1, 1, 2, 3, 4]);
  assert.equal(new Set(ISSUERS.map((i) => i.field)).size, ISSUERS.length);
});

test('consensus is the median, halves rounded up, and needs two governments', () => {
  assert.equal(consensusOf([snap('us', 2)]), null);
  assert.equal(consensusOf([snap('us', 2), snap('uk', 3)]).median, 3);
  const c = consensusOf([snap('us', 1), snap('uk', 2), snap('ca', 4)]);
  assert.equal(c.median, 2); assert.equal(c.highest, 4); assert.equal(c.agree, false);
  assert.match(c.text, /highest level 4 .* from Canada/);
  assert.equal(consensusOf([snap('us', 4), snap('nl', 4)]).agree, true);
  // A level for only part of a country counts one step lower in the median, not in the highest.
  const r = consensusOf([snap('us', 2), snap('ca', 3), snap('fr', 4, { regional: true }), snap('tw', 4, { regional: true })]);
  assert.equal(r.median, 3); assert.equal(r.highest, 4); assert.equal(r.agree, false);
});

test('changes are found between consecutive snapshots of one issuer', () => {
  const ch = changesOf('x', [snap('us', 2, { retrieved_at: '2026-12-01' }), snap('uk', 3), snap('us', 2, { retrieved_at: '2026-12-02' }), snap('us', 3, { retrieved_at: '2026-12-03' }), snap('us', 3, { regional: true, retrieved_at: '2026-12-04' })]);
  assert.deepEqual(ch.map((c) => [c.date, c.direction]), [['2026-12-03', 'up'], ['2026-12-04', 'regional']]);
});

test('history files are valid and consensus rows match them (run npm run build:advisories)', () => {
  const dir = 'data/advisories/history';
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 150);
  let withConsensus = 0;
  for (const f of files) {
    const h = readJson(path.join(dir, f));
    assert.equal(`${h.entity_id}.json`, f);
    const latest = new Map();
    let prev = '';
    for (const s of h.snapshots) {
      assert.ok(ISSUER[s.issuer] && s.level_norm >= 1 && s.level_norm <= 4 && s.source_id && s.license_id, `${f} ${s.issuer}`);
      assert.ok(s.retrieved_at >= prev, `${f} out of order`); prev = s.retrieved_at;
      latest.set(s.issuer, s);
    }
    const c = consensusOf([...latest.values()]);
    const file = `datasets/advisory-consensus/observations/${f}`;
    assert.equal(fs.existsSync(file), !!c, file);
    if (c) { withConsensus++; const row = readJson(file)[0]; assert.equal(row.value_num, c.median, f); assert.equal(row.value.text, c.text, f); }
  }
  assert.ok(withConsensus >= 150);
});

test('advisory history API filters the built files', { skip: !built && 'no dist/ build' }, async () => {
  const handle = createAdvisories(async (p) => readJson(path.join(DIST, p)));
  const get = async (u) => { const r = await handle(new Request(`https://diplomatica.io${u}`)); return { status: r.status, body: await r.json() }; };
  const h = await get('/v1/advisories/history/afghanistan?issuer=us');
  assert.equal(h.status, 200);
  assert.ok(h.body.count >= 1 && h.body.history.every((s) => s.issuer === 'us'));
  const ch = await get('/v1/advisories/changes?since=2026-01-01');
  assert.equal(ch.status, 200);
  assert.ok(Array.isArray(ch.body.data));
  assert.equal((await get('/v1/advisories/changes?issuer=de')).status, 400);
  assert.equal((await get('/v1/advisories/history/atlantis')).status, 404);
  assert.equal((await get('/v1/advisories/changes?since=yesterday')).status, 400);
});

test('advisory page strings have the same keys in every language', () => {
  const keys = Object.keys(advisoryStrings('en')).sort();
  assert.equal(advisoryLangs().length, 9);
  for (const l of advisoryLangs()) assert.deepEqual(Object.keys(advisoryStrings(l)).sort(), keys, l);
});
