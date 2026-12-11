// World Finance in every language: same string keys as English, every template renders
// without "undefined", and every coin guide and shared phrase is translated.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fin, finLangs, coinText, fmtRate, fmtPct, fmtDate, currencyName } from '../src/i18n/finance/index.js';

const shape = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? shape(v, `${p}${k}.`) : [`${p}${k}`])).sort();
const coins = JSON.parse(fs.readFileSync('data/coins.json', 'utf8')).coins;

test('every finance language file has the same keys as English', () => {
  const ref = shape(fin('en'));
  for (const l of finLangs()) assert.deepEqual(shape(fin(l)), ref, `${l} keys differ`);
});

test('every template renders with sample arguments and no undefined', () => {
  const walk = (o, p) => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'function') {
        const out = v(...Array.from({ length: v.length }, (_, i) => `x${i}`));
        assert.ok(!/undefined|NaN/.test(out), `${p}.${k}: ${out}`);
      } else if (Array.isArray(v)) assert.ok(v.flat().every((s) => typeof s === 'string' && s), `${p}.${k}`);
      else if (v && typeof v === 'object') walk(v, `${p}.${k}`);
      else assert.ok(typeof v === 'string' && v.length, `${p}.${k} is empty`);
    }
  };
  for (const l of finLangs()) walk(fin(l), l);
});

test('client-side templates keep their placeholders', () => {
  for (const l of finLangs()) {
    const c = fin(l).cmp;
    for (const ph of ['{a}', '{b}', '{from}', '{to}', '{hi}', '{lo}']) assert.ok(c.aria.includes(ph), `${l} cmp.aria ${ph}`);
    for (const ph of ['{ch}', '{hi}', '{lo}']) assert.ok(c.over.includes(ph), `${l} cmp.over ${ph}`);
    assert.equal(fin(l).map.classes.length, 5);
    assert.equal(fin(l).cmp.ranges.length, 4);
  }
});

test('every coin guide, type and consensus phrase is translated', () => {
  for (const l of finLangs().filter((x) => x !== 'en')) {
    const D = JSON.parse(fs.readFileSync(`data/i18n/finance/${l}.json`, 'utf8'));
    for (const c of coins) {
      assert.ok(D.coins[c.id]?.about, `${l} ${c.id} about missing`);
      assert.notEqual(coinText(l, c, 'about'), c.about, `${l} ${c.id} about untranslated`);
      assert.ok(D.kind[c.kind], `${l} kind "${c.kind}" missing`);
      if (c.consensus) assert.ok(D.consensus[c.consensus], `${l} consensus "${c.consensus}" missing`);
      if (c.supply_cap) assert.ok(!/ (million|billion) /.test(coinText(l, c, 'supply_cap')), `${l} ${c.id} supply_cap`);
      if (c.created_by) assert.ok(!/ and |who |community|contributors/.test(coinText(l, c, 'created_by')), `${l} ${c.id} created_by`);
    }
  }
});

test('English formatting is unchanged and other languages use their own', () => {
  assert.equal(fmtPct('en', 12.345), '+12.3%');
  assert.equal(fmtDate('en', '2026-12-11'), '11 December 2026');
  assert.equal(fmtRate('de', 1.2345), '1,2345');
  assert.equal(currencyName('ja', { code: 'JPY', name: 'Japanese yen' }), '日本円');
  assert.equal(currencyName('en', { code: 'JPY', name: 'Japanese yen' }), 'Japanese yen');
});
