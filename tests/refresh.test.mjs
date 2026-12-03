// The refresh scripts map API responses to observation rows. These tests use
// small fixtures, so they run offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowsFor, INDICATORS } from '../scripts/refresh/worldbank.mjs';
import { pickCandidates, gate } from '../scripts/refresh/wikidata-leaders.mjs';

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
  assert.equal(r.release, 'World Development Indicators: GDP (current US$) (NY.GDP.MKTP.CD), released 28 October 2026');
  assert.equal(r.url, 'https://data.worldbank.org/indicator/NY.GDP.MKTP.CD');
});

test('World Bank third-party series carry the review license; CO2 is scaled to tonnes', () => {
  const cpi = rowsFor(INDICATORS.find((i) => i.code === 'FP.CPI.TOTL.ZG'), [{ countryiso3code: 'JPN', date: '2025', value: 2.71 }], '2026-10-28');
  assert.equal(cpi[0].license_id, 'wdi-third-party');
  assert.equal(cpi[0].value, 2.7);
  const co2 = rowsFor(INDICATORS.find((i) => i.key === 'environment.co2_emissions'), [{ countryiso3code: 'JPN', date: '2024', value: 950.5 }], '2026-10-28');
  assert.equal(co2[0].value, 950500000);
});

test('Wikidata leaders: office holder beats direct statement, latest start wins, US skipped', () => {
  const b = (iso3, role, person, name, start, office, kind = 'office') => ({
    kind: { value: kind }, iso3: { value: iso3 }, country: { value: `http://www.wikidata.org/entity/Q-${iso3}` }, role: { value: role },
    person: { value: `http://www.wikidata.org/entity/${person}` }, personLabel: { value: name }, ...(start ? { start: { value: start } } : {}), ...(office ? { officeLabel: { value: office } } : {}),
  });
  const c = pickCandidates([
    b('FRA', 'hog', 'Q1', 'Old PM', '2024-01-09T00:00:00Z', 'Prime Minister of France'),
    b('FRA', 'hog', 'Q2', 'New PM', '2025-09-10T00:00:00Z', 'Prime Minister of France'),
    b('ITA', 'hog', 'Q3', 'Office Holder', '2022-10-22T00:00:00Z', 'Prime Minister of Italy'),
    b('ITA', 'hog', 'Q4', 'Newer Direct Statement', '2026-01-01T00:00:00Z', undefined, 'direct'),
    b('USA', 'hos', 'Q5', 'Someone', '2025-01-20T00:00:00Z'),
    b('DEU', 'hog', 'Q6', 'Q12345', '2025-05-06T00:00:00Z'),
  ]);
  assert.deepEqual(c.map((x) => `${x.entity_id}:${x.person}`), ['france:Q2', 'italy:Q3']);
  assert.equal(c[0].start, '2025-09-10');
});

test('Wikidata leaders gate: Factbook match or approval publishes; anything else waits for review', () => {
  const fb = {
    france: { hos: 'president emmanuel macron (since 14 may 2017)', hog: 'prime minister sebastien lecornu (since 10 september 2025)' },
    brazil: { hos: 'president luiz inacio lula da silva', hog: 'president luiz inacio lula da silva' },
    guyana: { hos: 'president mohamed irfaan ali', hog: 'prime minister mark phillips' },
    hungary: { hos: 'president tamas sulyok', hog: 'prime minister viktor orban' },
    bulgaria: { hos: 'president rumen radev', hog: 'prime minister rosen zhelyazkov' },
  };
  const c = (entity_id, role, person, name, office, start = '2020-01-01') => ({ entity_id, role, person, name, office, start, country: 'Q1', via: 'office' });
  const { rows, review } = gate([
    c('france', 'hos', 'Q1', 'Emmanuel Macron', 'President of the French Republic'),
    c('france', 'hog', 'Q2', 'Sébastien Lecornu', 'Padre y esposo'),
    c('brazil', 'hos', 'Q3', 'Lula', 'President of Brazil'), c('brazil', 'hog', 'Q3', 'Luiz Inácio Lula da Silva', 'President of Brazil'),
    c('guyana', 'hog', 'Q4', 'Hugo Chávez', 'Prime Minister of Guyana'),
    c('hungary', 'hog', 'Q5', 'Péter Magyar', 'Prime Minister of Hungary', '2026-04-30'),
    c('bulgaria', 'hog', 'Q6', 'Rumen Radev', 'Prime Minister of Bulgaria'),
  ], [{ entity_id: 'hungary', role: 'hog', person: 'Q5', start: '2026-05-09' }], (id) => fb[id] ?? {});
  const fr = rows.get('france')[0];
  assert.equal(fr.value.items[0].label, 'President of the French Republic (head of state)');
  assert.equal(fr.value.items[1].label, 'Head of government'); // vandalised office label dropped
  assert.equal(fr.license_id, 'cc0-community');
  assert.match(rows.get('brazil')[0].value.items[0].label, /head of state and government/);
  assert.ok(!rows.has('guyana'));
  assert.deepEqual(review.map((r) => r.name), ['Hugo Chávez', 'Rumen Radev']); // a former president as new PM still needs a check
  assert.equal(rows.get('hungary')[0].value.items[0].text, 'Péter Magyar, since 9 May 2026');
  assert.match(rows.get('hungary')[0].note, /checked/);
});
