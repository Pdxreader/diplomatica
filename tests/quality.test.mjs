// Data-quality strings and helpers: every language has the same keys, the naming note
// covers the disputed and differently named places, and the mixed-year summary is right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUALITY, hasNameNote, yearMix, yearOf } from '../src/i18n/quality.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { getEntities, getEntity } from '../src/lib/data.js';

test('quality strings exist in every language with the same keys', () => {
  const keys = Object.keys(QUALITY.en).sort();
  for (const lang of translatedLangs()) {
    assert.ok(QUALITY[lang], `missing quality strings for ${lang}`);
    assert.deepEqual(Object.keys(QUALITY[lang]).sort(), keys, lang);
    assert.match(QUALITY[lang].nameNote('/methodology/#names'), /href="\/methodology\/#names"/, lang);
    assert.match(QUALITY[lang].legacyNote(3, '/x/'), /3/, lang);
    assert.match(QUALITY[lang].sameYear('2024'), /2024/, lang);
  }
});

test('naming note covers every disputed place and the named cases', () => {
  for (const id of ['taiwan', 'kosovo', 'burma', 'west-bank', 'gaza-strip', 'western-sahara']) {
    assert.ok(getEntity(id), `${id} exists`);
    assert.ok(hasNameNote(getEntity(id)), id);
  }
  for (const e of getEntities().filter((x) => x.kind === 'disputed')) assert.ok(hasNameNote(e), e.id);
  assert.equal(hasNameNote(getEntity('france')), false);
});

test('yearMix summarises the years a ranking mixes', () => {
  const rows = ['2024', '2024', '2023', '2025-Q2', null].map((period) => ({ obs: { period } }));
  assert.deepEqual(yearMix(rows), { years: 3, lo: '2023', hi: '2025', top: '2024', nTop: 2, total: 5 });
  assert.equal(yearMix([{ obs: { period: '2024' } }, { obs: { period: '2024-06' } }]), null);
  assert.equal(yearOf({ period: '2026-Q3' }), '2026');
});
