// Press and Updates (/press/): text in every language with the same keys, every update
// has its words in every language, figures appear in the sentences, every figure names a
// known source and a period, and the files the page links to exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pressStrings, PRESS_LANGS } from '../src/i18n/press.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { PRESS_UPDATES, PRESS_SOURCES, pressImage, pressSvg, pressImages, statOf } from '../src/lib/press.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const shape = (v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);
const n = (u) => Object.fromEntries(u.stats.map((s) => [s.key, `<${s.key}>`]));
const bad = /undefined|NaN|null|\[object|\$\{/;

test('press text exists in English and every translated language, with the same keys', () => {
  assert.deepEqual([...PRESS_LANGS].sort(), ['en', ...translatedLangs()].sort());
  const en = shape(pressStrings('en'));
  for (const l of translatedLangs()) {
    assert.deepEqual(shape(pressStrings(l)), en, `press strings for ${l} differ from English`);
    for (const k of ['h1', 'title', 'desc', 'lede', 'link']) assert.notEqual(pressStrings(l)[k], pressStrings('en')[k], `${l}.${k} is not translated`);
  }
});

test('the logo answer links to the brand guide in every language', () => {
  for (const l of PRESS_LANGS) assert.match(pressStrings(l).qa.at(-1)[1], /\[\[[^\]]+\]\]/, l);
});

test('every update has its text, shipped items and figures in every language', () => {
  for (const u of PRESS_UPDATES) {
    for (const l of PRESS_LANGS) {
      const P = pressStrings(l);
      const T = P.updates[u.id];
      assert.ok(T, `${l}: no text for update ${u.id}`);
      for (const s of u.stats) assert.ok(P.stats[s.key], `${l}: no label for ${s.key}`);
      for (const item of u.shipped) assert.ok(T.shipped[item.key]?.length > 5, `${l}: ${u.id} shipped ${item.key}`);
      assert.deepEqual(Object.keys(T.shipped).sort(), u.shipped.map((s) => s.key).sort(), `${l}: shipped keys`);
      const text = [T.summary(n(u)), T.ai(n(u)), T.imageAlt(n(u)), T.gifAlt(n(u))].join(' ');
      assert.ok(!bad.test(text), `${l}: ${text}`);
      for (const k of ['pages', 'indexed']) assert.ok(T.summary(n(u)).includes(`<${k}>`), `${l}: summary lacks ${k}`);
      for (const k of ['crawlerRequests', 'assistantFetches']) assert.ok(T.ai(n(u)).includes(`<${k}>`), `${l}: ai text lacks ${k}`);
      assert.ok(T.imageAlt(n(u)).length > 60, `${l}: image alt too short`);
    }
  }
});

test('every figure has a source and a period, and updates are newest first', () => {
  const ids = PRESS_UPDATES.map((u) => u.id);
  assert.deepEqual([...ids].sort().reverse(), ids);
  for (const u of PRESS_UPDATES) {
    assert.match(u.published, /^\d{4}-\d{2}-\d{2}$/);
    for (const s of u.stats) {
      assert.ok(PRESS_SOURCES[s.source], `${u.id} ${s.key}: unknown source ${s.source}`);
      assert.ok(s.asOf || (s.from && s.to), `${u.id} ${s.key}: no period`);
      assert.ok(Number.isFinite(s.value) && s.value > 0, `${u.id} ${s.key}`);
    }
    // Human visit counts stay off the page until they grow (Jed, 2026-12-20).
    assert.ok(!u.stats.some((s) => /visit|click|view/i.test(s.key)));
    for (const item of u.shipped) assert.ok(item.path.startsWith('/') || item.path.startsWith('https://'), item.key);
  }
});

test('the drawn image is well formed and the files the page links to exist', () => {
  for (const u of PRESS_UPDATES) {
    const svg = pressSvg(u);
    assert.match(svg, /^<svg[^>]+viewBox/);
    assert.ok(!bad.test(svg));
    assert.ok(svg.includes(statOf(u, 'pages').value.toLocaleString('en-US')));
    assert.match(pressImage(u).path, /^\/media\/press\/[a-z0-9-]+\.svg$/);
    for (const p of [u.gif.path, u.poster.path, u.poster.small]) assert.ok(fs.existsSync(path.join(ROOT, 'public', p)), p);
    assert.equal(fs.statSync(path.join(ROOT, 'public', u.gif.path)).size, u.gif.bytes);
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'public/media/cards/press.jpg')));
  assert.equal(pressImages().length, PRESS_UPDATES.length * 2);
});
