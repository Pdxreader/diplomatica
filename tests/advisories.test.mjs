// Travel advisories: the one 1-4 scale, the consensus rule, change detection, the history
// files and the history API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ISSUER, ISSUERS, consensusOf, changesOf, alertsOf } from '../src/lib/advisory-scale.js';
import { createAlertFeeds } from '../src/api/advisory-alerts.js';
import { alertStrings, alertLangs, describeAlert } from '../src/i18n/advisory-alerts.js';
import { renderAlertFeed } from '../src/lib/alert-feed.js';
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

test('alerts catch level, own-scale, regional and reissue changes, one per government and day', () => {
  const al = alertsOf('x', [
    snap('jp', 4, { level_native: 4, retrieved_at: '2026-12-01' }),
    snap('us', 2, { retrieved_at: '2026-12-01' }),
    snap('jp', 4, { level_native: 3, retrieved_at: '2026-12-02', issued_at: '2026-12-02' }), // own scale down, shared level same
    snap('us', 2, { retrieved_at: '2026-12-02', issued_at: '2026-12-02' }), // reissued
    snap('us', 3, { retrieved_at: '2026-12-03', issued_at: '2026-12-03' }),
    snap('us', 3, { regional: true, retrieved_at: '2026-12-04' }),
    snap('jp', 1, { level_native: 0, retrieved_at: '2026-12-05', issued_at: '2026-12-05' }),
    snap('jp', 1, { level_native: 0, retrieved_at: '2026-12-06', issued_at: '2026-12-06' }), // Japan's daily feed date: not an alert
    snap('uk', 2, { retrieved_at: '2026-12-06' }),
    snap('uk', 2, { retrieved_at: '2026-12-07', issued_at: '2026-12-06' }),
    snap('uk', 2, { retrieved_at: '2026-12-07', issued_at: '2026-12-07' }), // same day: merged into one
  ]);
  assert.deepEqual(al.map((a) => [a.date, a.issuer, a.kind]), [
    ['2026-12-02', 'jp', 'lowered'], ['2026-12-02', 'us', 'updated'], ['2026-12-03', 'us', 'raised'], ['2026-12-04', 'us', 'regional'], ['2026-12-05', 'jp', 'lowered'], ['2026-12-07', 'uk', 'updated'],
  ]);
  assert.equal(al.at(-1).issued_at, '2026-12-07');
  assert.equal(new Set(al.map((a) => a.id)).size, al.length);
});

test('alert strings have the same keys in every language and describe every kind', () => {
  const keys = Object.keys(alertStrings('en')).sort();
  assert.equal(alertLangs().length, 9);
  const a = { id: 'a', date: '2026-12-03', issued_at: '2026-12-02', entity_id: 'x', issuer: 'us', kind: 'raised', before: { level_norm: 2, level_native: 2, level_text: 'Level 2', regional: false }, after: { level_norm: 3, level_native: 3, level_text: 'Level 3', regional: true }, url: 'https://example.org' };
  for (const l of alertLangs()) {
    assert.deepEqual(Object.keys(alertStrings(l)).sort(), keys, l);
    for (const kind of ['raised', 'lowered', 'regional', 'updated']) {
      const d = describeAlert(l, { ...a, kind }, 'X');
      assert.ok(d.title.includes('X') && d.lines.length >= 2 && d.kind, `${l} ${kind}`);
    }
  }
});

test('alert feeds render RSS and JSON Feed, filter by country, level and issuer', async () => {
  const data = [
    { id: '2026-12-03-us-x', date: '2026-12-03', issued_at: '2026-12-03', entity_id: 'x', issuer: 'us', kind: 'raised', before: { level_norm: 2, level_native: 2, level_text: 'L2 <b>', regional: false }, after: { level_norm: 3, level_native: 3, level_text: 'L3 & more', regional: false }, url: 'https://travel.state.gov/x', source_id: 'us-state-travel', license_id: 'public-domain-us-gov' },
    { id: '2026-12-02-uk-y', date: '2026-12-02', issued_at: '2026-12-02', entity_id: 'y', issuer: 'uk', kind: 'updated', before: { level_norm: 1, level_native: 0, level_text: 'None', regional: false }, after: { level_norm: 1, level_native: 0, level_text: 'None', regional: false }, url: 'https://www.gov.uk/y', source_id: 'uk-fcdo-travel', license_id: 'ogl-uk-3.0' },
  ];
  const fake = { names: { x: { en: 'Xland', es: 'Xlandia' }, y: { en: 'Yland' } }, issuers: [{ id: 'us', government: 'United States' }, { id: 'uk', government: 'United Kingdom' }], data };
  const handle = createAlertFeeds(async () => fake);
  const get = (u) => handle(new Request(`https://diplomatica.io${u}`));
  const rss = await get('/v1/advisories/alerts/x.xml');
  assert.equal(rss.status, 200);
  assert.match(rss.headers.get('content-type'), /rss\+xml/);
  const xml = await rss.text();
  assert.match(xml, /United States raised its travel advice for Xland to level 3/);
  assert.ok(!xml.includes('<b>') && xml.includes('&amp;lt;b&amp;gt;'), 'government text is escaped');
  assert.equal((xml.match(/<item>/g) ?? []).length, 1);
  const es = await (await get('/v1/advisories/alerts/x.json?lang=es')).json();
  assert.equal(es.version, 'https://jsonfeed.org/version/1.1');
  assert.match(es.items[0].title, /Xlandia/);
  const all = await (await get('/v1/advisories/alerts/all.json?levels=1')).json();
  assert.deepEqual(all.items.map((i) => i._diplomatica.kind), ['raised']);
  const uk = await (await get('/v1/advisories/alerts/all.json?issuer=uk')).json();
  assert.deepEqual(uk.items.map((i) => i._diplomatica.issuer), ['uk']);
  assert.equal((await get('/v1/advisories/alerts/atlantis.xml')).status, 404);
  assert.equal((await get('/v1/advisories/alerts/x.xml?lang=xx')).status, 400);
  assert.equal((await get('/v1/advisories/alerts/x.xml?issuer=de')).status, 400);
  assert.equal((await get('/v1/advisories/alerts/x.csv')).status, 404);
  const world = renderAlertFeed({ format: 'rss', lang: 'ar', alerts: data, names: fake.names, self: 'https://diplomatica.io/ar/travel-advisories/alerts/feed.xml' });
  assert.match(world.body, /<language>ar<\/language>/);
});

test('built alert files: JSON, world feeds in every language, no Japan feed-date noise', { skip: !built && 'no dist/ build' }, () => {
  const a = readJson(path.join(DIST, 'v1/advisories/alerts.json'));
  assert.ok(a.data.length > 0 && Object.keys(a.names).length >= 150);
  assert.ok(a.data.every((x) => x.kind && x.before && x.after && x.source_id && x.license_id && a.names[x.entity_id]));
  assert.ok(!a.data.some((x) => x.issuer === 'jp' && x.kind === 'updated' && x.after.level_native === 0));
  for (const l of alertLangs()) {
    const dir = l === 'en' ? 'travel-advisories/alerts' : `${l}/travel-advisories/alerts`;
    assert.ok(fs.existsSync(path.join(DIST, dir, 'index.html')), dir);
    assert.match(fs.readFileSync(path.join(DIST, dir, 'feed.xml'), 'utf8'), /<rss version="2.0"/);
    assert.equal(readJson(path.join(DIST, dir, 'feed.json')).version, 'https://jsonfeed.org/version/1.1');
  }
});
