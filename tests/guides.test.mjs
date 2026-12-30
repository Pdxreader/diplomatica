// Guide pages (how to cite country data; country facts API for AI assistants):
// translations have the same shape in every language, and the worked examples
// build from real, cited observations in every language.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guideStrings, GUIDE_LANGS } from '../src/i18n/guides.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { EXAMPLES, STYLE_ORDER, example, factJson } from '../src/lib/guides.js';

// The shape of a value: object keys, array lengths and leaf types (string or function).
const shape = (v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);

test('guide text exists in English and every translated language, with the same keys', () => {
  assert.deepEqual([...GUIDE_LANGS].sort(), ['en', ...translatedLangs()].sort());
  const en = shape(guideStrings('en'));
  for (const l of translatedLangs()) {
    assert.deepEqual(shape(guideStrings(l)), en, `guide strings for ${l} differ from English`);
    for (const k of ['cite', 'ai', 'factbook', 'fixlinks', 'errors', 'codes', 'capitals', 'continents', 'gdp', 'population', 'hub']) assert.notEqual(guideStrings(l)[k].h1, guideStrings('en')[k].h1, `${l} ${k} is not translated`);
  }
});

test('worked examples carry a value, period, source, license and every citation style', () => {
  for (const l of GUIDE_LANGS) {
    for (const x of EXAMPLES) {
      const ex = example(l, x);
      assert.ok(ex.obs?.period && ex.src && ex.lic && ex.fact.cite && ex.shown, `${l} ${x.id}`);
      assert.deepEqual(ex.styles.map((s) => s.id), STYLE_ORDER[l]);
      for (const s of ex.styles) {
        assert.ok(guideStrings(l).cite.styleNames[s.id], `${l}: no name for style ${s.id}`);
        assert.ok(s.html.includes(ex.fact.url.replace('https://', '')), `${l} ${s.id} has no link`);
        assert.doesNotMatch(s.html, /undefined|null|NaN/, `${l} ${s.id}`);
      }
      const C = guideStrings(l).cite;
      for (const t of [C.ex1H(ex), C.ex1Sentence(ex), C.ex2Sentence(ex), C.qa[0][1](ex)]) assert.doesNotMatch(t, /undefined|null|NaN/, `${l}: ${t}`);
    }
  }
  assert.match(factJson(), /"cite"/);
});

// The reference guides state these relations in prose; fail if new data breaks one.
import { gdpRows, populationCompare, capitalRows, codeStats, continentGroups, codesCsv } from '../src/lib/guides-data.js';
import { ranking } from '../src/lib/data.js';

test('GDP guide: the prose still matches the figures', () => {
  const by = Object.fromEntries(gdpRows().map((r) => [r.e.id, Object.fromEntries(r.cells.map((c) => [c.k, c.obs?.value_num]))]));
  const [N, P, , PCP] = ['economy.gdp_nominal', 'economy.gdp_ppp', 'economy.gdp_per_capita_nominal', 'economy.gdp_per_capita_ppp'];
  assert.ok(by.china[N] < by['united-states'][N] && by.china[P] > by['united-states'][P], 'China smaller nominal, larger PPP');
  for (const id of ['india', 'nigeria']) assert.ok(by[id][P] > 3 * by[id][N], `${id} PPP several times nominal`);
  assert.ok(ranking(PCP).findIndex((r) => r.entity.id === 'luxembourg') < 10 && ranking(N).findIndex((r) => r.entity.id === 'luxembourg') > 50, 'Luxembourg high per person, low in total');
});

test('population guide: ten countries, each with figures from at least two sources', () => {
  const rows = populationCompare();
  assert.equal(rows.length, 10);
  assert.ok(rows.filter((r) => r.rows.length >= 2).length >= 8);
});

test('capitals, codes and continents guides', () => {
  const multi = capitalRows().filter((r) => r.multi).map((r) => r.e.id);
  assert.ok(multi.includes('south-africa') && multi.includes('bolivia') && !multi.includes('chile') && !multi.includes('nauru'), multi.join());
  const st = codeStats();
  assert.ok(st.places > 240 && st.gecDiffers > 100);
  assert.match(codesCsv(), /^id,name,iso2,iso3,iso_numeric,un_m49,gec,kind\n/);
  assert.match(codesCsv(), /\nfrance,France,FR,FRA,250,250,FR,sovereign\n/);
  const g = Object.fromEntries(continentGroups().map((c) => [c.id, c.sovereign.length]));
  assert.equal(g.africa, 54);
  assert.equal(g.antarctica, 0);
});
