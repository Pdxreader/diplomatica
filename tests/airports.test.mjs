// Airports (OurAirports): CSV reading, place mapping, page data and translations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, entityOf } from '../scripts/refresh/ourairports.mjs';
import { airportPlaces, placeAirports, airportWorld } from '../src/lib/airports.js';
import { airportStrings, airportLangs } from '../src/i18n/airports.js';
import { translatedLangs } from '../src/i18n/strings/index.js';

test('CSV reader handles quotes, commas and doubled quotes', () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi"""\n'), [{ a: 'x, y', b: 'say "hi"' }]);
});

test('airports map to the right places', () => {
  assert.equal(entityOf({ iso_country: 'FR', iso_region: 'FR-IDF', name: 'x' }), 'france');
  assert.equal(entityOf({ iso_country: 'RE', iso_region: 'RE-U-A', name: 'x' }), 'france');
  assert.equal(entityOf({ iso_country: 'NO', iso_region: 'NO-21', name: 'Svalbard' }), 'svalbard');
  assert.equal(entityOf({ iso_country: 'UM', iso_region: 'UM-79', name: 'Wake Island Airfield' }), 'wake-island');
  assert.equal(entityOf({ iso_country: 'ZZ', iso_region: 'ZZ-U-A', name: 'x' }), null);
});

test('page data: counts add up and big countries have main airports', () => {
  const uk = placeAirports('united-kingdom');
  assert.ok(uk.main.some((a) => a.iata === 'LHR'));
  assert.equal(uk.total, Object.values(uk.counts).reduce((a, b) => a + b, 0));
  assert.ok(airportPlaces().length > 200);
  const w = airportWorld();
  assert.ok(w.scheduled > 3000 && w.large > 500, JSON.stringify(w));
});

test('airport strings exist in every language with the same keys', () => {
  const keys = (o) => Object.keys(o).sort().join(',');
  for (const l of translatedLangs()) assert.ok(airportLangs().includes(l), l);
  for (const l of airportLangs()) {
    assert.equal(keys(airportStrings(l)), keys(airportStrings('en')), l);
    assert.equal(keys(airportStrings(l).type), keys(airportStrings('en').type), l);
  }
});
