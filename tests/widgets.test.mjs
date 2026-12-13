// Embeddable widgets: text in every language with the same keys, every fact on the
// country card carries a period, source and license, and the copy-and-paste code keeps
// a visible credit link back to the page the figures come from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { widgetStrings, WIDGET_LANGS } from '../src/i18n/widgets.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { cardData, countrySnippet, rankSnippet, rankEmbedKeys, rankLabel } from '../src/lib/widgets.js';
import { getEntities } from '../src/lib/data.js';

const shape = (v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);

test('widget text exists in English and every translated language, with the same keys', () => {
  assert.deepEqual([...WIDGET_LANGS].sort(), ['en', ...translatedLangs()].sort());
  const en = shape(widgetStrings('en'));
  for (const l of translatedLangs()) {
    assert.deepEqual(shape(widgetStrings(l)), en, `widget strings for ${l} differ from English`);
    assert.notEqual(widgetStrings(l).h1, widgetStrings('en').h1, `${l} is not translated`);
  }
});

test('every card fact has a value, period, source and license with a URL', () => {
  for (const l of WIDGET_LANGS) {
    const d = cardData(l);
    assert.ok(Object.keys(d.countries).length > 200, `${l}: too few countries`);
    assert.ok(d.text.more.includes('{name}'));
    for (const [id, c] of Object.entries(d.countries)) {
      assert.ok(c.name && c.url.startsWith('https://diplomatica.io/'), `${l} ${id}`);
      for (const [label, text, period, source, license] of c.facts) {
        assert.ok(label && text && period && source && license, `${l} ${id} ${label}: ${[text, period, source, license]}`);
        assert.ok(d.licenses[license]?.startsWith('http'), `${l}: no URL for license ${license}`);
        assert.doesNotMatch(String(text), /undefined|null|NaN/, `${l} ${id} ${label}`);
      }
    }
  }
});

test('snippets are an iframe plus a credit link in the same language', () => {
  const japan = getEntities().find((e) => e.id === 'japan');
  for (const l of WIDGET_LANGS) {
    const c = countrySnippet(l, japan, 'dark');
    assert.match(c, /<iframe src="https:\/\/diplomatica\.io\/embed\/country\/\?c=japan/);
    assert.match(c, /theme=dark/);
    assert.match(c, new RegExp(`<a href="https://diplomatica.io${l === 'en' ? '' : `/${l}`}/country/japan/">`));
    const key = rankEmbedKeys(l)[0];
    const r = rankSnippet(l, key);
    assert.match(r, new RegExp(`/embed/${l === 'en' ? '' : `${l}/`}rank/${key.replace('.', '\\.')}/"`));
    assert.ok(r.includes(rankLabel(l, key).replace(/&/g, '&amp;')));
    assert.ok(!c.includes('undefined') && !r.includes('undefined'));
  }
});
