// Airports (OurAirports): CSV reading, place mapping, page data and translations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, entityOf, junkRecords, build } from '../scripts/refresh/ourairports.mjs';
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

test('duplicate and stub records are left out', () => {
  const rows = [
    { ident: 'CYEG', name: 'Edmonton International Airport', iata_code: 'YEG' },
    { ident: 'CA-1291', name: '(Duplicate)YEG', iata_code: '' },
    { ident: 'CA-1292', name: 'YEG', iata_code: '' },
    { ident: 'VE-0526', name: '(Misplaced duplicate?)Aeropuerto internacional Simón bolivar', iata_code: '' },
    { ident: 'AR-0768', name: '[Duplicate] Aeropuerto Pergamino', iata_code: '' },
  ];
  assert.deepEqual([...junkRecords(rows)].sort(), ['AR-0768', 'CA-1291', 'CA-1292', 'VE-0526']);
  const head = 'ident,type,name,latitude_deg,longitude_deg,elevation_ft,iso_country,iso_region,municipality,scheduled_service,icao_code,iata_code,wikipedia_link';
  const csv = `${head}\nCYEG,large_airport,Edmonton International Airport,53.3,-113.58,2373,CA,CA-AB,Edmonton,yes,CYEG,YEG,\nCA-1291,large_airport,(Duplicate)YEG,53.3,-113.58,2371,CA,CA-AB,Edmonton,yes,,,\n`;
  const { airports } = build(csv);
  assert.deepEqual(airports.canada.airports.map((a) => a.ident), ['CYEG']);
  assert.equal(airports.canada.counts.large_airport, 1);
});

test('no duplicate records in the published airport list', () => {
  for (const p of airportPlaces()) for (const a of p.airports) assert.ok(!/duplicate/i.test(a.name), a.name);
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
