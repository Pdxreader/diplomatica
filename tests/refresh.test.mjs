// The refresh scripts map API responses to observation rows. These tests use
// small fixtures, so they run offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowsFor, INDICATORS } from '../scripts/refresh/worldbank.mjs';
import { leaderRows } from '../scripts/refresh/wikidata-leaders.mjs';

test('World Bank rows: latest three years, mapped entities only, rounded, cited', () => {
  const ind = INDICATORS.find((i) => i.code === 'NY.GDP.MKTP.CD');
  const api = [2025, 2024, 2023, 2022].map((y) => ({ countryiso3code: 'FRA', date: String(y), value: 3.1e12 + y + 0.4 }))
    .concat([{ countryiso3code: 'EUU', date: '2025', value: 1 }, { countryiso3code: 'PSE', date: '2025', value: 1 }, { countryiso3code: 'DEU', date: '2025', value: null }]);
  const rows = rowsFor(ind, api, '2026-10-28');
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => r.period), ['2025', '2024', '2023']);
  const r = rows[0];
  assert.equal(r.entity_id, 'france');
  assert.equal(r.value, Math.round(3.1e12 + 2025.4));
  assert.equal(r.license_id, 'cc-by-4.0');
  assert.match(r.release, /updated 28 October 2026/);
  assert.equal(r.url, 'https://data.worldbank.org/indicator/NY.GDP.MKTP.CD');
});

test('World Bank third-party series carry the review license; CO2 is scaled to tonnes', () => {
  const cpi = rowsFor(INDICATORS.find((i) => i.code === 'FP.CPI.TOTL.ZG'), [{ countryiso3code: 'JPN', date: '2025', value: 2.71 }], '2026-10-28');
  assert.equal(cpi[0].license_id, 'wdi-third-party');
  assert.equal(cpi[0].value, 2.7);
  const co2 = rowsFor(INDICATORS.find((i) => i.key === 'environment.co2_emissions'), [{ countryiso3code: 'JPN', date: '2024', value: 950.5 }], '2026-10-28');
  assert.equal(co2[0].value, 950500000);
});

test('Wikidata leaders: current statements, latest start wins, joint role merged, US skipped', () => {
  const b = (iso3, role, person, name, start, office, kind = 'office') => ({ kind: { value: kind },
    iso3: { value: iso3 }, country: { value: `http://www.wikidata.org/entity/Q-${iso3}` }, role: { value: role },
    person: { value: person }, personLabel: { value: name }, ...(start ? { start: { value: start } } : {}), ...(office ? { officeLabel: { value: office } } : {}),
  });
  const rows = leaderRows([
    b('FRA', 'hos', 'p1', 'Emmanuel Macron', '2017-05-14T00:00:00Z', 'President of France'),
    b('FRA', 'hog', 'p2', 'Old PM', '2024-01-09T00:00:00Z', 'Prime Minister of France'),
    b('FRA', 'hog', 'p3', 'New PM', '2025-09-10T00:00:00Z', 'Prime Minister of France'),
    b('BRA', 'hos', 'p4', 'Lula', '2023-01-01T00:00:00Z', 'President of Brazil'),
    b('BRA', 'hog', 'p4', 'Lula', '2023-01-01T00:00:00Z', 'President of Brazil'),
    b('USA', 'hos', 'p5', 'Someone', '2025-01-20T00:00:00Z'),
    b('DEU', 'hog', 'p6', 'Q12345', '2025-05-06T00:00:00Z'),
    b('ITA', 'hog', 'p7', 'Office Holder', '2022-10-22T00:00:00Z', 'Prime Minister of Italy'),
    b('ITA', 'hog', 'p8', 'Newer Direct Statement', '2026-01-01T00:00:00Z', undefined, 'direct'),
    b('CAN', 'hos', 'p9', 'Charles III', '2022-09-08T00:00:00Z', 'monarch of Canada'),
  ]);
  const fr = rows.get('france')[0];
  assert.deepEqual(fr.value.items.map((i) => i.text), ['Emmanuel Macron, since 14 May 2017', 'New PM, since 10 September 2025']);
  assert.equal(fr.value.items[0].label, 'President of France (head of state)');
  assert.equal(fr.license_id, 'cc0-community');
  assert.equal(rows.get('brazil')[0].value.items.length, 1);
  assert.match(rows.get('brazil')[0].value.items[0].label, /head of state and government/);
  assert.ok(!rows.has('united-states'));
  assert.ok(!rows.has('germany'));
  assert.equal(rows.get('italy')[0].value.items[0].text, 'Office Holder, since 22 October 2022');
  assert.equal(rows.get('canada')[0].value.items[0].label, 'Monarch of Canada (head of state)');
});
