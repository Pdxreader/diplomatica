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
    assert.notEqual(guideStrings(l).cite.h1, guideStrings('en').cite.h1, `${l} is not translated`);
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
