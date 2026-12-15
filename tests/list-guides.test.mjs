// List guides (largest economies, most populous countries, landlocked countries ...):
// text in every language with the same keys, prose that builds without gaps, and the
// relations the prose states in words still true of the data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guideStrings, GUIDE_LANGS } from '../src/i18n/guides.js';
import { LIST_ORDER, LIST_DATA, listContext, landAreaOf, areaOf, isLandlocked } from '../src/lib/list-guides.js';
import { GUIDE_PATHS, GUIDE_ORDER } from '../src/lib/guides-data.js';
import { isTranslatable } from '../src/i18n/locales.js';
import { SITEMAPS } from '../src/lib/sitemaps.js';
import { ranking, rankOf, getEntity, currentValue } from '../src/lib/data.js';

const bad = /undefined|null|NaN|\[object/;

test('list guides are registered: paths, hub order, translated, in the sitemap', () => {
  const pages = new Set(SITEMAPS.pages().map(([p]) => p));
  for (const k of LIST_ORDER) {
    assert.ok(GUIDE_PATHS[k] && GUIDE_ORDER.includes(k), k);
    assert.ok(isTranslatable(GUIDE_PATHS[k]), `${k} not translatable`);
    assert.ok(pages.has(GUIDE_PATHS[k]), `${k} not in sitemap`);
  }
});

test('list guide text is translated and builds without gaps in every language', () => {
  for (const l of GUIDE_LANGS) {
    const G = guideStrings(l).lists;
    for (const k of LIST_ORDER) {
      if (l !== 'en') assert.notEqual(G[k].h1, guideStrings('en').lists[k].h1, `${l} ${k} is not translated`);
      const { x, data } = listContext(k, l);
      for (const [name, v] of Object.entries(x)) assert.doesNotMatch(String(v), bad, `${l} ${k} x.${name}`);
      const K = G[k];
      const texts = [K.title, K.desc, K.lede].map((t) => (typeof t === 'function' ? t(x) : t)).concat(K.qa.flatMap(([q, a]) => [q, a(x)]));
      for (const t of texts) assert.doesNotMatch(t, bad, `${l} ${k}: ${t}`);
      for (const t of data.tables) assert.ok(K.tables[t.id]?.h, `${l} ${k}: no heading for table ${t.id}`);
    }
  }
});

test('every row has a cited figure with source, license and period or date', () => {
  for (const k of LIST_ORDER) {
    const { tables } = LIST_DATA[k]();
    for (const t of tables) {
      assert.ok(t.rows.length > 0, `${k} ${t.id} empty`);
      for (const r of t.rows) for (const c of Object.values(r.cells)) {
        if (!c?.obs) continue;
        assert.ok(c.obs.source_id && c.obs.license_id && (c.obs.period || c.obs.as_of), `${k} ${r.e.id}`);
      }
    }
  }
});

// The prose states these in words; fail if new data makes one false.
test('list guides: the prose still matches the data', () => {
  // Most populous: India passed China.
  const pop = ranking('people.population');
  assert.deepEqual([pop[0].entity.id, pop[1].entity.id], ['india', 'china']);
  // Richest: Switzerland and Iceland rank higher at market rates than at PPP; the US is the
  // richest country of more than 100 million people; Monaco and Liechtenstein's PPP figures
  // come from the Factbook.
  for (const id of ['switzerland', 'iceland']) assert.ok(rankOf(id, 'economy.gdp_per_capita_nominal').rank < rankOf(id, 'economy.gdp_per_capita_ppp').rank, id);
  assert.equal(ranking('economy.gdp_per_capita_ppp').find((x) => (currentValue(x.entity.id, 'people.population')?.value_num ?? 0) > 1e8).entity.id, 'united-states');
  for (const id of ['monaco', 'liechtenstein']) assert.equal(currentValue(id, 'economy.gdp_per_capita_ppp').source_id, 'cia-factbook-final', id);
  // Area: the US is larger by total area, China by land area.
  const us = getEntity('united-states'), cn = getEntity('china');
  assert.ok(areaOf(us).n > areaOf(cn).n && landAreaOf(cn) > landAreaOf(us));
  // Smallest: the Holy See, an enclave in Rome.
  assert.equal(LIST_DATA.smallest().facts.top[0].e.id, 'holy-see');
  // Landlocked: none in North America or Oceania, Bolivia and Paraguay in South America,
  // exactly two doubly landlocked, three on the Caspian.
  const L = LIST_DATA.landlocked().facts;
  const by = Object.fromEntries(L.counts.map((c) => [c.id, c.rows.map((r) => r.e.id).sort()]));
  assert.ok(!by['north-america'] && !by.oceania);
  assert.deepEqual(by['south-america'], ['bolivia', 'paraguay']);
  assert.deepEqual(L.doubly.map((r) => r.e.id).sort(), ['liechtenstein', 'uzbekistan']);
  assert.equal(L.caspian.length, 3);
  assert.ok(isLandlocked(getEntity('kazakhstan')));
  // Time zones: six for the US (named in the text), two for China (Beijing and Xinjiang time).
  const T = LIST_DATA.timezones().facts;
  assert.equal(T.us.obs.value_num, 6);
  assert.equal(T.cn.obs.value_num, 2);
  assert.equal(currentValue('india', 'travel.time_zone_count').value_num, 1);
});
