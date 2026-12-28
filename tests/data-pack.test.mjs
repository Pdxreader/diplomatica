// The Country Data Pack tables (scripts/lib/data-pack.mjs): tags, flags, ready-made
// tables and release diffs, on a handful of made-up rows, plus one check on the real pack.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tagRows, countryTable, tldOf, fieldCatalog, latestTable, countryYear, regionalTable, businessDays, diffRows,
  periodInfo, valueKind, stdUnit, rowIdOf, toCsv, OBS_COLUMNS,
} from '../scripts/lib/data-pack.mjs';

const entities = [
  { id: 'aland', name: 'Aland', iso2: 'AL', iso3: 'ALA', iso_num: '001', m49: '001', gec: 'AA', kind: 'sovereign', region: 'Europe', capital: 'A', centroid: [60, 20] },
  { id: 'bora', name: 'Bora', iso2: 'BO', iso3: 'BOR', iso_num: '002', m49: '002', gec: 'BB', kind: 'sovereign', region: 'Africa', capital: 'B', centroid: [1, 2] },
  { id: 'cove', name: 'Cove', iso3: 'COV', kind: 'dependency', parent_id: 'aland', region: 'Europe' },
  { id: 'dune', name: 'Dune', iso3: 'DUN', kind: 'sovereign', region: 'Africa' },
];
const fields = [
  { key: 'people.population', label: 'Population', category: 'people', unit: 'people', rankable: true },
  { key: 'economy.gdp_nominal', label: 'GDP', category: 'economy', unit: 'USD', rankable: true },
  { key: 'military.expenditure', label: 'Military spending', category: 'military', unit: 'percent of GDP', rankable: true },
];
const sources = new Map([['a', { priority: 50, cadence: 'yearly' }], ['b', { priority: 10, cadence: 'monthly' }]]);
const licenses = new Map([['cc-by-4.0', { id: 'cc-by-4.0' }], ['public-domain-us-gov', { id: 'public-domain-us-gov' }]]);
const row = (entity_id, field_key, value_num, period, source_id = 'a', extra = {}) => ({ entity_id, field_key, value_num, period, source_id, license_id: source_id === 'a' ? 'cc-by-4.0' : 'public-domain-us-gov', method: 'estimate', unit: fields.find((f) => f.key === field_key)?.unit, ...extra });
const rows = [
  row('aland', 'people.population', 1000, '2024'), row('aland', 'people.population', 1100, '2025'),
  row('aland', 'people.population', 2000, '2025', 'b', { method: 'factbook_final', value_text: '2,000 (2025 est.)' }),
  row('bora', 'people.population', 500, '2025'), row('dune', 'people.population', 300, '2015'),
  row('aland', 'economy.gdp_nominal', 50000, '2025', 'a', { method: 'reported' }),
  row('bora', 'economy.gdp_nominal', 10000, '2025'), row('dune', 'economy.gdp_nominal', 9000, '2025'),
  row('aland', 'military.expenditure', 2, '2025', 'a', { unit: '%' }),
  row('bora', 'people.population', 450, '2026', 'a', { method: 'forecast' }),
];
const tagged = tagRows(rows, { entities, fields, sources, licenses, buildYear: 2026 });
const find = (e, k, p, s = 'a') => tagged.find((r) => r.entity_id === e && r.field_key === k && r.period === p && r.source_id === s);

test('tags, audience, kind and period on every row', () => {
  const pop = find('aland', 'people.population', '2025');
  assert.equal(pop.audience, 'general');
  assert.match(pop.tags, /demographics/);
  assert.match(pop.tags, /population/);
  assert.equal(find('aland', 'military.expenditure', '2025').audience, 'security');
  assert.equal(find('aland', 'military.expenditure', '2025').unit, 'percent', '"%" becomes "percent"');
  assert.equal(find('aland', 'economy.gdp_nominal', '2025').value_kind, 'official');
  assert.equal(find('aland', 'people.population', '2025', 'b').value_kind, 'estimate', 'Factbook "est." is an estimate');
  assert.equal(find('bora', 'people.population', '2026').value_kind, 'forecast');
  assert.deepEqual(periodInfo('2024/25'), { year: 2024, type: 'fiscal_year' });
  assert.deepEqual(periodInfo('2024-05-01'), { year: 2024, type: 'date' });
  assert.deepEqual(periodInfo(null), { year: null, type: 'none' });
  assert.equal(valueKind({ method: 'computed' }), 'derived');
  assert.equal(stdUnit('metric tonnes'), 'tonnes');
  assert.equal(pop.attribution_required, true);
  assert.equal(find('aland', 'people.population', '2025', 'b').attribution_required, false);
});

test('latest, stale and disagreement flags', () => {
  // Same period: the higher-priority source wins; a forecast never does.
  assert.equal(find('aland', 'people.population', '2025').is_latest, true);
  assert.equal(find('aland', 'people.population', '2025', 'b').is_latest, false);
  assert.equal(find('aland', 'people.population', '2024').is_latest, false);
  assert.equal(find('bora', 'people.population', '2025').is_latest, true);
  assert.equal(find('bora', 'people.population', '2026').is_latest, false);
  assert.equal(find('dune', 'people.population', '2015').is_stale, true, 'over five years old');
  assert.equal(find('bora', 'people.population', '2025').is_stale, false);
  // 1,100 vs 2,000 is more than 25% apart.
  assert.equal(find('aland', 'people.population', '2025').diverges_from, 'b');
  assert.equal(find('aland', 'people.population', '2025', 'b').diverges_from, 'a');
  assert.equal(find('bora', 'people.population', '2025').diverges_from, null);
});

test('row ids are stable and unique', () => {
  assert.equal(rowIdOf(rows[0]), rowIdOf({ ...rows[0], value_num: 9 }), 'the value is not part of the id');
  assert.notEqual(rowIdOf(rows[0]), rowIdOf(rows[1]));
  const twice = tagRows([rows[0], { ...rows[0] }], { entities, fields, sources, licenses, buildYear: 2026 });
  assert.equal(new Set(twice.map((r) => r.row_id)).size, 2);
  assert.ok(toCsv(OBS_COLUMNS, tagged).startsWith('row_id,entity_id,'));
});

test('country code table joins currencies, World Bank groups and web domains', () => {
  const c = countryTable(entities, {
    currencies: [{ code: 'EUR', places: ['aland', 'cove'] }, { code: 'ALD', places: ['aland'] }],
    wb: [{ iso3: 'ALA', entity_id: 'aland', wb_region: 'Europe & Central Asia', wb_income_group: 'High income' }, { iso3: 'BOR', entity_id: null, wb_region: 'Sub-Saharan Africa', wb_income_group: 'Low income' }],
    tlds: new Map([['aland', tldOf('al')]]),
  });
  const a = c.find((x) => x.entity_id === 'aland');
  assert.equal(a.currency_codes, 'ALD;EUR');
  assert.equal(a.wb_income_group, 'High income');
  assert.equal(a.internet_tld, '.al');
  assert.equal(a.continent, 'Europe');
  assert.equal(c.find((x) => x.entity_id === 'bora').wb_income_group, 'Low income', 'matched by ISO3 when entity_id is missing');
  assert.equal(c.find((x) => x.entity_id === 'cove').parent_id, 'aland');
  assert.equal(tldOf('.jp; note - also .jpn'), '.jp');
});

test('field catalog counts coverage and sources', () => {
  const cat = fieldCatalog(tagged, { fields, sources, categories: [{ id: 'people', title: 'People and society' }] });
  const pop = cat.find((f) => f.key === 'people.population');
  assert.equal(pop.places, 3);
  assert.equal(pop.sources, 'a;b');
  assert.equal(pop.first_year, 2015);
  assert.equal(pop.update_schedule, 'yearly | monthly');
  assert.equal(pop.category_title, 'People and society');
});

test('latest table ranks sovereign states and adds per-person figures', () => {
  const countries = countryTable(entities);
  const latest = latestTable(tagged, { countries, fields });
  const gdp = latest.filter((r) => r.field_key === 'economy.gdp_nominal');
  assert.deepEqual(gdp.map((r) => [r.entity_id, r.rank]).sort(), [['aland', 1], ['bora', 2], ['dune', 3]]);
  const a = gdp.find((r) => r.entity_id === 'aland');
  assert.equal(a.per_person, 45.4545, "rounded to 4 decimals below 100");
  assert.equal(a.per_person_unit, 'USD per person');
  assert.equal(a.percentile, 100);
  assert.equal(latest.find((r) => r.field_key === 'people.population' && r.entity_id === 'aland').per_person, null, 'no population per person');
  const reg = regionalTable(latest, countries, ['economy.gdp_nominal', 'people.population']);
  const world = reg.find((r) => r.group === 'World' && r.field_key === 'economy.gdp_nominal');
  assert.equal(world.countries, 3);
  assert.equal(world.median, 10000);
  assert.equal(world.total, 69000);
});

test('country-year panel keeps one source per series', () => {
  const { keys, rows: panel } = countryYear(tagged, { minPlaces: 1 });
  assert.ok(keys.includes('people.population'));
  const a25 = panel.find((r) => r.entity_id === 'aland' && r.year === 2025);
  assert.equal(a25['people.population'], 1100, 'source a, which gives the latest value');
  assert.ok(!panel.some((r) => r.entity_id === 'bora' && r.year === 2026), 'no forecasts');
});

test('business days follow ISO weekends, holidays and make-up days', () => {
  const days = businessDays([{ entity_id: 'x', weekend: [6, 7], years: [2026], source_id: 's', license_id: 'mit', days: [
    { date: '2026-01-01', kind: 'holiday', name: 'New Year' }, { date: '2026-01-04', kind: 'makeup_workday', name: 'Make-up' },
  ] }]);
  assert.equal(days.length, 365);
  const d = (iso) => days.find((r) => r.date === iso);
  assert.equal(d('2026-01-01').is_working_day, false);
  assert.equal(d('2026-01-02').weekday, 'Fri');
  assert.equal(d('2026-01-03').is_weekend, true);
  assert.equal(d('2026-01-04').is_working_day, true, 'a make-up Sunday is a working day');
  assert.equal(d('2026-01-05').is_working_day, true);
});

test('change file finds added, changed and removed rows', () => {
  const next = tagged.map((r) => (r.entity_id === 'bora' && r.field_key === 'economy.gdp_nominal' ? { ...r, value_num: 11000 } : r)).filter((r) => r.entity_id !== 'dune');
  next.push({ ...tagged[0], row_id: 'new0000000000000', value_num: 1 });
  const diff = diffRows(tagged, next);
  assert.deepEqual([...new Set(diff.map((c) => c.change))], ['changed', 'added', 'removed']);
  assert.equal(diff.find((c) => c.change === 'changed').new_value, '11000');
  assert.equal(diff.filter((c) => c.change === 'removed').length, tagged.filter((r) => r.entity_id === 'dune').length);
  assert.deepEqual(diffRows(tagged, tagged), []);
});
