// Translated pages (src/i18n/): every language has the same strings, answers read
// cleanly, and the security section stays out of translated pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { strings, translatedLangs } from '../src/i18n/strings/index.js';
import { LOCALES, splitLang, isTranslatable, langPath } from '../src/i18n/locales.js';
import { answers, keyFacts, leaders, translatedRankKeys } from '../src/i18n/country.js';
import { placeName } from '../src/i18n/names.js';
import { value } from '../src/i18n/format.js';
import { getEntities, getEntity, isSecurityKey, getField } from '../src/lib/data.js';

const shape = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? shape(v, `${p}${k}.`) : [`${p}${k}`])).sort();

test('every locale has a strings file and the same keys as Spanish', () => {
  assert.deepEqual(translatedLangs().sort(), LOCALES.map((l) => l.code).sort());
  const ref = shape(strings('es'));
  for (const l of translatedLangs()) {
    const keys = shape(strings(l));
    assert.deepEqual(keys.filter((k) => !ref.includes(k)), [], `${l} has extra keys`);
    assert.deepEqual(ref.filter((k) => !keys.includes(k)), [], `${l} is missing keys`);
  }
});

test('every language translates the same rankings', () => {
  const es = [...translatedRankKeys('es')].sort();
  assert.ok(es.length > 30);
  for (const l of translatedLangs()) assert.deepEqual([...translatedRankKeys(l)].sort(), es, l);
  for (const k of es) assert.ok(!isSecurityKey(k), `${k} is a security ranking`);
});

test('answers and key figures read cleanly in every language', () => {
  const bad = /undefined|NaN|null|\[object|\$\{/;
  const sample = ['united-states', 'japan', 'france', 'china', 'brazil', 'egypt', 'germany', 'south-korea', 'world', 'pacific-ocean', 'gaza-strip', 'svalbard'];
  for (const l of translatedLangs()) {
    for (const id of sample) {
      const e = getEntity(id);
      for (const a of answers(l, e)) {
        assert.ok(a.q && a.a, `${l} ${id} ${a.key} empty`);
        assert.ok(!bad.test(a.q + a.a), `${l} ${id} ${a.key}: ${a.q} ${a.a}`);
        assert.ok(!isSecurityKey(a.key), `${l} ${id} answers a security question`);
      }
      for (const k of keyFacts(l, e)) assert.ok(!bad.test(k.text + k.label), `${l} ${id} ${k.key}: ${k.label} ${k.text}`);
    }
  }
});

test('every place has a name in every language', () => {
  for (const l of translatedLangs()) for (const e of getEntities()) assert.ok(placeName(e, l), `${l} ${e.id}`);
  assert.equal(placeName(getEntity('japan'), 'ja'), '日本');
  assert.equal(placeName(getEntity('germany'), 'es'), 'Alemania');
  assert.equal(placeName(getEntity('gaza-strip'), 'fr'), 'Bande de Gaza');
});

test('leaders keep the English name when no translation is known', () => {
  const L = leaders('ja', getEntity('france'));
  assert.ok(L.lines.length >= 2);
  for (const x of L.lines) assert.ok(x.name && x.roleText);
});

test('numbers and money use the language’s own format', () => {
  const f = getField('economy.gdp_nominal');
  assert.match(value('de', { value_num: 4.44e12, unit: 'USD' }, f), /4,44/);
  assert.match(value('ja', { value_num: 4.44e12, unit: 'USD' }, f), /兆/);
  assert.match(value('fr', { value_num: 12.5, unit: 'percent' }), /^12,5\s%$/);
});

test('paths: language folders, translated pages and hreflang targets', () => {
  assert.deepEqual(splitLang('/ja/country/japan/'), { lang: 'ja', path: '/country/japan/' });
  assert.deepEqual(splitLang('/country/japan/'), { lang: 'en', path: '/country/japan/' });
  assert.ok(isTranslatable('/country/japan/'));
  assert.ok(!isTranslatable('/country/ukraine/security/'));
  assert.ok(!isTranslatable('/teach/'));
  assert.ok(!isTranslatable('/rank/military.expenditures/', translatedRankKeys('es')));
  assert.equal(langPath('en', '/rank/'), '/rank/');
  assert.equal(langPath('ar', '/rank/'), '/ar/rank/');
});
