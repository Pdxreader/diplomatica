// Home page graphics: every language has the same strings, and every popular country
// card has a photo with a full credit, a flag and a population with its source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOME } from '../src/i18n/home.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { getMedia, currentValue } from '../src/lib/data.js';

const POPULAR = ['united-states', 'china', 'india', 'brazil', 'germany', 'nigeria', 'japan', 'mexico', 'france', 'indonesia', 'united-kingdom', 'ukraine'];

test('home strings exist in every language with the same keys', () => {
  const keys = Object.keys(HOME.en).sort();
  for (const lang of translatedLangs()) {
    assert.ok(HOME[lang], `missing home strings for ${lang}`);
    assert.deepEqual(Object.keys(HOME[lang]).sort(), keys, lang);
  }
});

test('popular country cards have a credited photo, a flag and a cited population', () => {
  for (const id of POPULAR) {
    const m = getMedia(id);
    assert.ok(m.photo?.path_small && m.photo.creator && m.photo.license_name && m.photo.source_url, `${id} photo credit`);
    assert.ok(m.flag?.path, `${id} flag`);
    const pop = currentValue(id, 'people.population');
    assert.ok(pop?.value_num && pop.source_id && pop.period && pop.license_id, `${id} population`);
  }
});
