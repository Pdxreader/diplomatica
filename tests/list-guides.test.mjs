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
      const texts = [K.title, K.desc, K.lede].map((t) => (typeof t === 'function' ? t(x) : t)).concat(K.qa.flatMap(([q, a]) => [typeof q === 'function' ? q(x) : q, a(x)]));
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

// Guides added 2026-12-16 (Easter holidays, most public holidays, coastline, extreme poverty).
test('Easter dates and the Easter holiday claims still hold', async () => {
  const { westernEaster, orthodoxEaster } = await import('../src/lib/list-guides.js');
  const iso = (d) => d.toISOString().slice(0, 10);
  for (const [y, w, o] of [[2025, '2025-04-20', '2025-04-20'], [2026, '2026-04-05', '2026-04-12'], [2027, '2027-03-28', '2027-05-02'], [2028, '2028-04-16', '2028-04-16']]) {
    assert.equal(iso(westernEaster(y)), w, `western ${y}`);
    assert.equal(iso(orthodoxEaster(y)), o, `orthodox ${y}`);
  }
  const E = LIST_DATA.easter();
  const west = E.tables[0].rows, ids = new Set(west.map((r) => r.e.id));
  // "The United States has no federal holiday at Easter"; China, Switzerland (de text) have none.
  for (const id of ['united-states', 'china', 'switzerland']) assert.ok(!ids.has(id), id);
  // UK, Germany: Good Friday and Easter Monday; Brazil: Good Friday; Austria: no Good Friday.
  for (const id of ['united-kingdom', 'germany']) { const r = west.find((x) => x.e.id === id); assert.ok(r.cells.fri && r.cells.mon, id); }
  assert.ok(west.find((x) => x.e.id === 'brazil').cells.fri);
  assert.ok(!west.find((x) => x.e.id === 'austria')?.cells.fri);
  // Holy Thursday "mostly in Latin America".
  const latin = E.facts.thu.filter((r) => ['South America', 'Central America and the Caribbean'].includes(r.e.region) || r.e.id === 'mexico');
  assert.ok(latin.length * 2 > E.facts.thu.length, 'Holy Thursday mostly Latin America');
  // Arabic page: Lebanon is among the Arab countries with an Easter holiday.
  assert.ok(E.facts.arab.some((r) => r.e.id === 'lebanon'));
});

test('public holidays, coastline and poverty guides: the prose still matches the data', () => {
  const H = LIST_DATA.mostholidays().facts;
  assert.equal(H.bottom.entity.id, 'switzerland');
  assert.ok(H.ca.obs.value_num < H.median, 'Canada below the median');
  assert.ok(H.jp.rank <= 50, 'Japan has "many" holidays (ja text)');
  const C = LIST_DATA.coastline().facts;
  assert.deepEqual(C.top.slice(0, 2).map((x) => x.entity.id), ['canada', 'indonesia']);
  assert.equal(C.shortest.entity.id, 'monaco');
  assert.match(currentValue('france', 'geography.coastline').value.note, /3,427 km/, 'fr text: metropolitan France 3,427 km');
  assert.ok(C.top[0].obs.value_num * 2 > C.world.value_num, 'Canada has more than half (stated as a share)');
  const P = LIST_DATA.poverty().facts;
  assert.ok(P.top.every((x) => x.obs.unit === 'percent' && x.obs.source_id === 'wb-wdi'));
  assert.match(P.top[0].obs.release, /2021 PPP/, '$3.00 a day line at 2021 PPP');
});

// Daylight saving time guide (added 2026-12-17): claims the text makes in words.
test('daylight saving time guide: the prose still matches the data', async () => {
  const { dstOf } = await import('../src/lib/list-guides.js');
  const D = LIST_DATA.dst().facts;
  const st = (id) => dstOf(getEntity(id))?.status;
  // Dates the text names: US/Canada, Europe (EU, UK, Ukraine ... same day), southern hemisphere.
  for (const k of ['eu', 'us', 'au', 'nz', 'cl', 'eg', 'lb']) assert.ok(D[k].fwd && D[k].back, k);
  assert.ok(D.us.fwd < D.eu.fwd, 'US goes forward before Europe');
  for (const id of ['united-kingdom', 'germany', 'spain', 'portugal']) assert.equal(dstOf(getEntity(id)).fwd, D.eu.fwd, id);
  assert.equal(dstOf(getEntity('canada')).fwd, D.us.fwd);
  for (const k of ['au', 'nz', 'cl']) assert.ok(D[k].back < D[k].fwd, `${k} southern hemisphere`);
  assert.ok(D.south.every((r) => /^(09|10)$/.test(r.d.fwd.slice(5, 7))), 'south moves forward in September or October');
  // "Most are in Europe and North America"; big countries with no DST.
  const by = Object.fromEntries(D.counts.map((c) => [c.id, c.rows.length]));
  assert.ok(by.europe + by['north-america'] > (D.yes.length + D.part.length) / 2);
  assert.deepEqual(D.bigNone.slice(0, 2).map((r) => r.e.id).sort(), ['china', 'india']);
  assert.ok(D.noShare > 0.5, 'most people live without clock changes');
  // en: Hawaii and most of Arizona, US territories; EU question: Turkey, Russia, Belarus, Iceland.
  const us = currentValue('united-states', 'travel.time_zones').value.list;
  for (const z of ['America/Phoenix', 'Pacific/Honolulu']) assert.ok(us.some((s) => s.startsWith(z) && !/summer/.test(s)), z);
  for (const id of ['puerto-rico', 'guam', 'virgin-islands', 'american-samoa', 'northern-mariana-islands', 'turkey', 'russia', 'belarus', 'iceland']) assert.equal(st(id), 'no', id);
  // Recent changes named in the about text; es: Mexico only on the northern border.
  for (const id of ['brazil', 'iran', 'jordan', 'syria']) assert.equal(st(id), 'no', id);
  assert.equal(st('egypt'), 'yes');
  assert.equal(st('mexico'), 'part');
  assert.ok(currentValue('mexico', 'travel.time_zones').value.list.find((s) => s.startsWith('America/Mexico City')).match(/:\s*UTC[^,]*$/), 'Mexico City has no summer time');
  // fr: Saskatchewan and Yukon; zh: China, Hong Kong, Macau, Taiwan; ja/ko: Japan, both Koreas.
  const ca = currentValue('canada', 'travel.time_zones').value.list;
  for (const z of ['America/Regina', 'America/Whitehorse']) assert.ok(ca.some((s) => s.startsWith(z) && !/summer/.test(s)), z);
  for (const id of ['china', 'hong-kong', 'macau', 'taiwan', 'japan', 'south-korea', 'north-korea']) assert.equal(st(id), 'no', id);
  // pt: Brazil UTC−3 at Brasília (America/Sao_Paulo zone); de: all of Germany's neighbours on the EU dates.
  assert.match(currentValue('brazil', 'travel.time_zones').value.list[0], /UTC−03:00$/);
  for (const id of ['denmark', 'poland', 'czechia', 'austria', 'switzerland', 'france', 'luxembourg', 'belgium', 'netherlands']) assert.equal(dstOf(getEntity(id)).fwd, D.eu.fwd, id);
  // ar: Egypt, Lebanon and the Palestinian territories change; the Gulf, Iraq, Jordan, Syria do not.
  for (const id of ['lebanon', 'west-bank', 'gaza-strip']) assert.equal(st(id), 'yes', id);
  for (const id of ['saudi-arabia', 'united-arab-emirates', 'iraq']) assert.equal(st(id), 'no', id);
  // About text: the dash rows are only places with one change in the window.
  assert.ok(D.oneWay.every((r) => Boolean(r.d.fwd) !== Boolean(r.d.back)));
});
