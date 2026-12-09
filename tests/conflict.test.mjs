// UCDP conflict refresh: country codes, death rows and the active-conflict list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iso3ForGw, gwList } from '../scripts/lib/gw.mjs';
import { cyRows, acdRows, conflictName } from '../scripts/refresh/ucdp.mjs';

test('Gleditsch-Ward codes map to today\'s countries', () => {
  assert.equal(iso3ForGw(365, 2025), 'RUS');
  assert.equal(iso3ForGw(365, 1990), null); // the Soviet Union is not Russia
  assert.equal(iso3ForGw(345, 2010), 'SRB');
  assert.equal(iso3ForGw(678, 2015), 'YEM');
  assert.equal(iso3ForGw(972, 2025), 'TON');
  assert.deepEqual(gwList('365, 369'), [365, 369]);
});

test('country-year rows keep every year for totals and add a world sum', () => {
  const { rows, last } = cyRows([
    { year: '2025', country_id: '369', cumulative_total_deaths_in_orgvio_best: '100', sb_total_deaths_best: '90', ns_total_deaths_best: '0', os_total_deaths_best: '10' },
    { year: '1990', country_id: '369', cumulative_total_deaths_in_orgvio_best: '0', sb_total_deaths_best: '0' },
    { year: '2025', country_id: '220', cumulative_total_deaths_in_orgvio_best: '5', sb_total_deaths_best: '0' },
  ], '261');
  assert.equal(last, 2025);
  const ua = rows.get('ukraine');
  assert.ok(ua.some((r) => r.field_key === 'conflict.deaths_total' && r.period === '1990'));
  assert.ok(ua.every((r) => r.license_id === 'cc-by-4.0' && r.source_id === 'ucdp-orgvio-cy'));
  assert.equal(rows.get('world').find((r) => r.field_key === 'conflict.deaths_total' && r.period === '2025').value_num, 105);
});

test('active conflicts are listed where fought and for foreign parties', () => {
  const c = { conflict_id: '1', location: 'Russia (Soviet Union), Ukraine', side_a: 'Government of Russia (Soviet Union)', side_b: 'Government of Ukraine', side_a_2nd: 'Government of North Korea', side_b_2nd: '',
    incompatibility: '3', territory_name: 'Crimea', year: '2025', intensity_level: '2', type_of_conflict: '2', start_date: '2014-02-27', start_date2: '2022-02-24', gwno_a: '365', gwno_b: '369', gwno_a_2nd: '731', gwno_b_2nd: '', gwno_loc: '365, 369' };
  assert.equal(conflictName(c), 'Russia vs Ukraine');
  const { rows } = acdRows([c], [{ conflict_id: '1', year: '2025', bd_best: '1000' }], '261', new Set(['ukraine', 'north-korea', 'france']));
  assert.equal(rows.get('ukraine').find((r) => r.field_key === 'conflict.status').value_num, 2);
  assert.equal(rows.get('ukraine').find((r) => r.field_key === 'conflict.active_conflicts').value.items[0].deaths, 1000);
  assert.ok(rows.get('north-korea').some((r) => r.field_key === 'conflict.foreign_conflicts'));
  assert.equal(rows.get('france').length, 1);
});
