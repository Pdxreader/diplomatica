// Checked corrections to Factbook entries win over the frozen CIA rows, and refreshes keep them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { currentValue, getEntities, getEntity } from '../src/lib/data.js';
import { borderCountries } from '../src/lib/answers.js';
import { gateGroups } from '../scripts/refresh/wikidata-groups.mjs';
import { currentCode } from '../scripts/refresh/worldbank.mjs';
import { build } from '../scripts/refresh/ourairports.mjs';

const text = (key) => JSON.stringify(currentValue('ghana', key).value);

test('Ghana shows the corrected entries', () => {
  for (const [key, want, not] of [
    ['intro.background', /December 2024 election/, null],
    ['government.executive_branch', /BAWUMIA \(NPP\) 41\.8%/, /NPC/],
    ['government.judicial_branch', /at least 9 other justices/, /13 justices/],
    ['government.diplomats_from_us', /ASAD/, /OLSON/],
    ['government.national_anthem_s', /GBORDZOE/, /unknown/],
    ['space.key_space_program_milestones', /All Nations University/, /Gabonese/],
    ['economy.exchange_rates', /\(GHS\)/, /GHC/],
    ['transportation.major_airports', /Accra International Airport/, /Kotoka/],
    ['government.group_memberships', /6 March 1957/, /1 January 1957/],
  ]) {
    assert.match(text(key), want, key);
    if (not) assert.doesNotMatch(text(key), not, key);
  }
  assert.equal(currentValue('ghana', 'economy.public_debt').value_num, 44.7);
});

test('Ghana seats by party add up to the size of Parliament', () => {
  const items = currentValue('ghana', 'government.legislative_branch').value.items;
  const seats = items.find((i) => /seats per party/.test(i.label)).text.match(/\((\d+)\)/g).map((s) => Number(s.slice(1, -1)));
  assert.equal(seats.reduce((a, b) => a + b, 0), parseInt(items.find((i) => i.label === 'number of seats').text, 10));
});

test('a refresh keeps the corrections', () => {
  const group = { slug: 'g', expected: 1, dates: [{ id: 'ghana', since: '1957-03-06' }] };
  const { final } = gateGroups({ g: [{ id: 'ghana', start: '1957-01-01' }] }, new Map(), [group]);
  assert.equal(final.get('g')[0].start, '1957-03-06');
  assert.equal(currentCode('cedis (GHC) per US dollar -'), 'cedis (GHS) per US dollar -');
  assert.equal(currentCode('euros (EUR) per US dollar -'), 'euros (EUR) per US dollar -');
  const csv = 'ident,type,name,iso_country,iso_region,municipality,scheduled_service,iata_code,icao_code,latitude_deg,longitude_deg,elevation_ft,wikipedia_link\n'
    + 'DGAA,large_airport,Kotoka International Airport,GH,GH-AA,Accra,yes,ACC,DGAA,5.6,-0.17,205,\n';
  assert.equal(build(csv).airports.ghana.airports[0].name, 'Accra International Airport');
});

test('every land neighbour in the Factbook line is recognised', () => {
  const ids = (id) => borderCountries(getEntity(id), getEntities()).map((e) => e.id).sort();
  assert.deepEqual(ids('ghana'), ['burkina-faso', 'cote-divoire', 'togo']);
  assert.deepEqual(ids('ireland'), ['united-kingdom']);
  assert.deepEqual(ids('canada'), ['denmark', 'united-states']);
  assert.ok(ids('croatia').includes('bosnia-and-herzegovina'));
  assert.ok(ids('poland').includes('russia'));
  // Between sovereign states, a border shows on both sides (France borders Brazil and Suriname in French Guiana).
  for (const e of getEntities().filter((x) => x.kind === 'sovereign')) {
    for (const o of ids(e.id).filter((x) => x !== 'france' && getEntity(x).kind === 'sovereign')) assert.ok(ids(o).includes(e.id), `${e.id} and ${o}`);
  }
});
