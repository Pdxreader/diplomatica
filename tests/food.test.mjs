// Crops and food trade (USDA FAS PSD): data shape, place mapping, page data and translations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COMMODITIES, MEASURES, fieldKey } from '../scripts/refresh/usda-psd-commodities.mjs';
import { crop, crops, placeFood, foodYear, inEu, cropBySlug, foodPath } from '../src/lib/food.js';
import { foodStrings, foodLangs, amount } from '../src/i18n/food.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { cropJson, placeJson } from '../src/lib/food-api.js';

const fields = JSON.parse(fs.readFileSync('datasets/usda-psd/fields.json', 'utf8'));

test('fields.json lists every commodity and measure, and nothing is rankable on /rank/', () => {
  const keys = new Set(fields.map((f) => f.key));
  for (const c of COMMODITIES) for (const m of MEASURES) assert.ok(keys.has(fieldKey(c.id, m.id)), fieldKey(c.id, m.id));
  assert.ok(keys.has('agriculture.food_trade_year'));
  // The EU is one place in USDA data, so /rank/ (sovereign states only) would leave out France and Germany.
  assert.ok(fields.every((f) => f.rankable === false && f.category === 'agriculture'));
});

test('latest year, world totals and the biggest producers look right', () => {
  const y = foodYear();
  assert.match(y, /^\d{4}\/\d{2}$/);
  const wheat = crop('wheat');
  assert.ok(wheat.tables.production.world > 5e8, `world wheat ${wheat.tables.production.world}`);
  const top5 = wheat.tables.production.rows.slice(0, 5).map((r) => r.entity.id);
  assert.ok(top5.includes('china') && top5.includes('india') && top5.includes('european-union'), top5.join());
  assert.equal(crop('soybeans').tables.exports.rows[0].entity.id, 'brazil');
  assert.equal(crop('palm_oil').tables.production.rows[0].entity.id, 'indonesia');
  for (const c of crops()) {
    assert.ok(c.tables.production.rows.length >= 10, `${c.id} has few producers`);
    for (const r of c.tables.production.rows) assert.ok(r.obs.source_id === 'usda-psd' && r.obs.license_id && r.obs.period === y);
    const shares = c.tables.production.rows.reduce((s, r) => s + (r.share ?? 0), 0);
    assert.ok(shares > 90 && shares < 100.5, `${c.id} shares add to ${shares}`);
  }
});

test('country sections: ranks, EU members and slugs', () => {
  const br = placeFood('brazil');
  assert.ok(br.topRanks.some((t) => t.crop.id === 'soybeans' && t.measure === 'production' && t.rank === 1));
  assert.ok(inEu('france') && !inEu('norway'));
  assert.equal(cropBySlug('palm-oil').id, 'palm_oil');
  assert.equal(foodPath('palm_oil'), '/food/palm-oil/');
  const j = cropJson('wheat');
  assert.ok(j.cite && j.source.license_id === 'cc-by-4.0' && j.rankings.exports.length > 10);
  const p = placeJson('egypt');
  assert.ok(p.crops.find((c) => c.crop === 'wheat').imports.world_rank <= 5);
  assert.ok(placeJson('france').eu_note);
});

test('food strings exist in every language with the same keys', () => {
  const keys = (o) => Object.keys(o).sort().join(',');
  for (const l of translatedLangs()) assert.ok(foodLangs().includes(l), l);
  const en = foodStrings('en');
  for (const l of foodLangs()) {
    const s = foodStrings(l);
    assert.equal(keys(s), keys(en), l);
    for (const k of ['crop', 'cropLower', 'group', 'measure', 'qaH', 'qaA', 'tableH']) assert.equal(keys(s[k]), keys(en[k]), `${l}.${k}`);
    for (const c of COMMODITIES) assert.ok(s.crop[c.id] && s.cropLower[c.id], `${l} ${c.id}`);
    assert.ok(amount(l, 143200000).length > 4);
  }
});
