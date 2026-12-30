// Data freshness page and change log: translations have the same shape in every
// language, and every logged change cites both sides (period, source, license).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshnessStrings, FRESHNESS_LANGS } from '../src/i18n/freshness.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { getSources, getLicenses, getField } from '../src/lib/data.js';
import { allChanges, changeValues, changeForApi, sourceFreshness, nonCountrySources, freshnessTotals } from '../src/lib/changes.js';

const shape = (v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);

test('freshness text exists in English and every translated language, with the same keys', () => {
  assert.deepEqual([...FRESHNESS_LANGS].sort(), ['en', ...translatedLangs()].sort());
  const en = shape(freshnessStrings('en'));
  for (const l of translatedLangs()) {
    assert.deepEqual(shape(freshnessStrings(l)), en, `freshness strings for ${l} differ from English`);
    assert.notEqual(freshnessStrings(l).title, freshnessStrings('en').title, `${l} is not translated`);
  }
});

test('every logged change cites both sides with a known source and license', () => {
  const sources = getSources(), licenses = getLicenses();
  for (const c of allChanges()) {
    assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(['new_period', 'revised', 'source'].includes(c.kind), c.kind);
    for (const r of [c.prev, c.next]) {
      assert.ok(sources.has(r.source_id), `${c.entity_id} ${c.field_key}: unknown source ${r.source_id}`);
      assert.ok(licenses.has(r.license_id), `${c.entity_id} ${c.field_key}: unknown license ${r.license_id}`);
    }
    assert.ok(getField(c.field_key), c.field_key);
    const v = changeValues(c);
    assert.ok(v.prev !== '' && v.next !== '', `${c.entity_id} ${c.field_key}: empty display`);
  }
  const api = changeForApi(allChanges()[0]);
  assert.ok(api.previous.license.id && api.current.source.id && api.url.startsWith('https://diplomatica.io/country/'));
});

test('freshness totals add up', () => {
  const t = freshnessTotals();
  assert.equal(t.byYear.reduce((s, b) => s + b.n, 0), t.facts);
  assert.equal(sourceFreshness().reduce((s, r) => s + r.facts, 0), t.facts);
  assert.ok(t.fresh > 0 && t.fresh < t.facts);
});

test('the gap between the /sources/ and /freshness/ counts is what the pages say it is', () => {
  assert.equal(freshnessTotals().sources + nonCountrySources().length, getSources().size);
  // The text on both pages says these supply exchange rates and coin prices. A new source
  // that feeds no country page needs that text (all languages) updated.
  assert.deepEqual(nonCountrySources().map((s) => s.id).sort(), ['coingecko', 'ecb-eurofxref', 'nbp-rates']);
});
