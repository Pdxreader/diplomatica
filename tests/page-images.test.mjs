// Drawn images (src/lib/page-images.js): holiday calendars, airport maps, continent and
// capital maps. Each is valid SVG with a title and the credit in the image, the alt text
// exists in every language, and the ImageObject carries the licence fields.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holidayYears } from '../src/lib/holidays.js';
import { airportPlaces } from '../src/lib/airports.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { airportStrings } from '../src/i18n/airports.js';
import { imageStrings } from '../src/i18n/images.js';
import {
  holidayImage, holidayCalendarSvg, airportImage, airportMapSvg, continentIds, continentImage, continentMapSvg,
  capitalsImage, capitalsMapSvg, drawnImageObject,
} from '../src/lib/page-images.js';

const wellFormed = (svg, what) => {
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"[^>]* role="img"/, what);
  assert.match(svg, /<title id="t">[^<]+<\/title>/, `${what}: title`);
  assert.ok(svg.trim().endsWith('</svg>'), `${what}: closed`);
  assert.equal((svg.match(/<text\b/g) ?? []).length, (svg.match(/<\/text>/g) ?? []).length, `${what}: text tags balanced`);
  assert.doesNotMatch(svg, /undefined|NaN/, `${what}: no missing values`);
  // Every tag outside <style> is well formed: name, then name="value" attributes with no stray quotes.
  for (const tag of svg.replace(/<style>[\s\S]*?<\/style>/g, '').match(/<[^>]*>/g)) {
    assert.match(tag, /^<\/?[\w:]+(\s+[\w:-]+="[^"<]*")*\s*\/?>$/, `${what}: bad tag ${tag.slice(0, 120)}`);
  }
};

test('every holiday page has a calendar with its source in the image', () => {
  let n = 0;
  for (const [id, years] of holidayYears()) for (const [year, h] of years) {
    if (!h.rows.length) continue;
    const img = holidayImage(id, year);
    assert.ok(img?.alt && img.width && img.height, `${id} ${year}`);
    if (n++ % 40) continue; // draw a sample; drawing all is the build's job
    const svg = holidayCalendarSvg(id, year);
    wellFormed(svg, `${id} ${year}`);
    assert.match(svg, /python-holidays|MIT/, `${id}: source`);
    assert.match(svg, /CC BY 4\.0/, `${id}: licence`);
  }
  assert.ok(n > 400, `only ${n} calendars`);
});

test('airport maps draw the listed airports on the locator map', () => {
  const withMap = airportPlaces().filter((p) => airportImage(p.entity.id));
  assert.ok(withMap.length > 200, `only ${withMap.length} airport maps`);
  for (const id of ['japan', 'united-states', 'france', 'fiji']) {
    const img = airportImage(id), svg = airportMapSvg(id);
    wellFormed(svg, id);
    assert.equal((svg.match(/<circle class="ap/g) ?? []).length, img.count, `${id}: one dot per airport`);
    assert.match(svg, /OurAirports/, `${id}: source`);
  }
});

test('continent and capital maps', () => {
  assert.deepEqual(continentIds(), ['africa', 'asia', 'europe', 'north-america', 'south-america', 'oceania']);
  for (const c of continentIds()) { wellFormed(continentMapSvg(c), c); assert.ok(continentImage(c).alt); }
  wellFormed(capitalsMapSvg(), 'capitals');
  assert.ok(capitalsImage().count >= 190, `capitals on map: ${capitalsImage().count}`);
});

test('image strings exist in every language', () => {
  const langs = ['en', ...translatedLangs()];
  const keys = Object.keys(imageStrings('en')).sort();
  for (const lang of langs) {
    assert.deepEqual(Object.keys(imageStrings(lang)).sort(), keys, lang);
    const A = airportStrings(lang);
    for (const scope of ['all', 'scheduled', 'main']) assert.doesNotMatch(A.mapAlt('X', '3', scope), /undefined/, `${lang} ${scope}`);
    assert.ok(A.mapCaption('X') && A.mapCredit && A.mapOpen && A.mapH, lang);
  }
});

test('drawn ImageObjects carry the licence fields', () => {
  const o = drawnImageObject(holidayImage('japan', [...holidayYears().get('japan').keys()][0]));
  for (const k of ['contentUrl', 'creator', 'creditText', 'copyrightNotice', 'license', 'acquireLicensePage', 'width', 'height', 'caption']) assert.ok(o[k], k);
});

test('every indexed field page has its own world map with a unique file name', async () => {
  const { fieldMapKeys, fieldImage, fieldMapSvg, regionsMapSvg, codesMapSvg, lessonImage } = await import('../src/lib/page-images.js');
  const { LESSONS } = await import('../src/lib/lessons.js');
  const keys = fieldMapKeys();
  assert.ok(keys.length > 150, `only ${keys.length} field maps`);
  const paths = keys.map((k) => fieldImage(k).path);
  assert.equal(new Set(paths).size, paths.length, 'field map file names are unique');
  for (const k of [keys[0], 'economy.gdp_nominal', 'government.government_type'].filter((k) => keys.includes(k))) wellFormed(fieldMapSvg(k), k);
  wellFormed(regionsMapSvg(), 'regions');
  wellFormed(codesMapSvg(), 'codes');
  for (const l of LESSONS) assert.ok(lessonImage(l)?.alt, `lesson ${l.slug} has a map`);
});
