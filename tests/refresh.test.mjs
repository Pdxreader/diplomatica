// The refresh scripts map API responses to observation rows. These tests use
// small fixtures, so they run offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowsFor, INDICATORS, COMPOSITES, compositeRows, exchangeRows, licenseFromMeta, findMeta } from '../scripts/refresh/worldbank.mjs';
import { flagDisagreements } from '../scripts/refresh/lib.mjs';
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

test('World Bank third-party series carry the review license; total GHG replaces EDGAR CO2', () => {
  const cpi = rowsFor(INDICATORS.find((i) => i.code === 'FP.CPI.TOTL.ZG'), [{ countryiso3code: 'JPN', date: '2025', value: 2.71 }], '2026-10-28', 'cc-by-4.0');
  assert.equal(cpi[0].license_id, 'wdi-third-party', 'a known third-party series stays third-party even if metadata says CC BY');
  assert.equal(cpi[0].value, 2.7);
  assert.ok(!INDICATORS.some((i) => i.code.startsWith('EN.GHG.CO2')), 'IEA-EDGAR fossil CO2 is CC BY-NC-ND and must not be ingested');
  const ghg = rowsFor(INDICATORS.find((i) => i.key === 'environment.ghg_emissions'), [{ countryiso3code: 'JPN', date: '2024', value: 1050.46 }], '2026-10-28');
  assert.equal(ghg[0].value, 1050.5);
  assert.equal(ghg[0].unit, 'million tonnes CO2e');
});

test('World Bank licenses come from series metadata; ITU and unreadable metadata are third-party', () => {
  assert.equal(licenseFromMeta('SP.POP.TOTL', 'CC BY-4.0'), 'cc-by-4.0');
  assert.equal(licenseFromMeta('SP.POP.TOTL', 'CC BY 4.0'), 'cc-by-4.0');
  assert.equal(licenseFromMeta('FP.CPI.TOTL.ZG', 'Custom'), 'wdi-third-party');
  assert.equal(licenseFromMeta('SH.STA.MMRT', null), 'wdi-third-party');
  assert.equal(licenseFromMeta('IT.CEL.SETS.P2', 'CC BY-4.0'), 'wdi-third-party');
  assert.equal(licenseFromMeta('X', 'CC BY-NC 4.0'), 'wdi-third-party');
  const meta = { source: [{ concept: [{ variable: [{ id: 'SP.POP.TOTL', metatype: [{ id: 'Topic', value: 'Health' }, { id: 'License_Type', value: 'CC BY-4.0' }] }] }] }] };
  assert.equal(findMeta(meta, 'License_Type'), 'CC BY-4.0');
});

test('World Bank composites keep the Factbook shape; a third-party part makes the row third-party', () => {
  const s = (rows, license = 'cc-by-4.0') => ({ rows, lastUpdated: '2026-10-28', license });
  const fr = (y, v) => ({ countryiso3code: 'FRA', date: String(y), value: v });
  const lit = compositeRows(COMPOSITES.find((c) => c.key === 'people.literacy'), {
    'SE.ADT.LITR.ZS': s([fr(2022, 99.04)]), 'SE.ADT.LITR.MA.ZS': s([fr(2022, 99.1)]), 'SE.ADT.LITR.FE.ZS': s([fr(2022, 98.97)]),
  });
  assert.deepEqual(lit[0].value.items, [{ label: 'total population', text: '99% (2022)' }, { label: 'male', text: '99.1% (2022)' }, { label: 'female', text: '99% (2022)' }]);
  assert.equal(lit[0].value_num, 99);
  const mob = compositeRows(COMPOSITES.find((c) => c.key === 'communications.mobile_phones'), {
    'IT.CEL.SETS': s([fr(2024, 77512000)], 'wdi-third-party'), 'IT.CEL.SETS.P2': s([fr(2024, 117.4)], 'wdi-third-party'),
  });
  assert.equal(mob[0].value.items[0].text, '77.5 million (2024)');
  assert.equal(mob[0].license_id, 'wdi-third-party');
  const sec = compositeRows(COMPOSITES.find((c) => c.key === 'economy.gdp_by_sector'), {
    'NV.AGR.TOTL.ZS': s([fr(2024, 1.44)]), 'NV.IND.TOTL.ZS': s([fr(2024, 17.5), fr(2023, 17)]), 'NV.SRV.TOTL.ZS': s([fr(2024, 70.4)]),
  });
  assert.equal(sec.length, 1, 'a year without agriculture is not a sector breakdown');
  assert.equal(sec[0].value_num, null);
  assert.equal(sec[0].license_id, 'cc-by-4.0');
});

test('Exchange rates keep the Factbook currency line, so the currency answer still reads', () => {
  const rows = exchangeRows({ rows: [{ countryiso3code: 'FRA', date: '2025', value: 0.88541 }, { countryiso3code: 'DEU', date: '2025', value: 0.885 }], lastUpdated: '2026-10-28', license: 'wdi-third-party' },
    (id) => (id === 'france' ? 'euros (EUR) per US dollar -' : null));
  assert.equal(rows.length, 1, 'places without a Factbook currency line are skipped');
  assert.deepEqual(rows[0].value.items, [{ label: 'Currency', text: 'euros (EUR) per US dollar -' }, { label: 'Exchange rates 2025', text: '0.885 (2025)' }]);
  assert.equal(rows[0].license_id, 'wdi-third-party');
});

test('Fresh values far off the Factbook are flagged, not hidden: 2 points for rates, 25% for levels, never for external debt', () => {
  const fb = new Map([['economy.public_debt|2023', { value_num: 98.5 }], ['economy.gdp_ppp|2024', { value_num: 100 }], ['people.population_growth|2025', { value_num: 0.02 }],
    ['economy.inflation_cpi|2024', { value_num: 2 }], ['economy.debt_external|2023', { value_num: 1e9 }]]);
  const rows = new Map([['france', [
    { field_key: 'economy.public_debt', unit: 'percent of GDP', period: '2023', value_num: 116, note: 'n' },
    { field_key: 'economy.gdp_ppp', unit: 'USD', period: '2024', value_num: 140, note: 'n' },
    { field_key: 'economy.gdp_ppp', unit: 'USD', period: '2025', value_num: 500, note: 'n' },
    { field_key: 'people.population_growth', unit: 'percent', period: '2025', value_num: 0.47, note: 'n' },
    { field_key: 'economy.inflation_cpi', unit: 'percent', period: '2024', value_num: 4.5, note: 'n' },
    { field_key: 'economy.debt_external', unit: 'USD', period: '2023', value_num: 9e9, note: 'n' },
  ]]]);
  const flagged = flagDisagreements(rows, { lookup: () => fb });
  assert.deepEqual(flagged.map((f) => f.field_key), ['economy.gdp_ppp', 'economy.inflation_cpi', 'economy.public_debt']);
  const [debt, ppp, later, growth, cpi] = rows.get('france');
  assert.match(debt.note, /17.5 percentage points/);
  assert.match(cpi.note, /2.5 percentage points/);
  assert.equal(growth.review, undefined, 'a near-zero growth rate moving 0.45 points is not flagged');
  assert.equal(ppp.review, 'factbook-disagreement');
  assert.match(ppp.note, /Differs by 40% from the CIA World Factbook figure for 2024/);
  assert.match(ppp.note, /benchmark years/);
  assert.equal(ppp.value_num, 140, 'the fresh value is kept');
  assert.equal(later.review, undefined, 'no Factbook value for that period, nothing to compare');
  assert.equal(rows.get('france')[5].review, undefined, 'external debt is never compared');
});

test('UNHCR rows: hosted, displaced and fled counts in the Factbook shape', async () => {
  const { rowsFrom } = await import('../scripts/refresh/unhcr.mjs');
  const rows = rowsFrom(2025,
    [{ coa_iso: 'FRA', refugees: '650,000', asylum_seekers: 140000, idps: 0, stateless: 2634 }, { coa_iso: 'XXX', refugees: 5 }],
    [{ coo_iso: 'FRA', refugees: 81 }]);
  const r = rows.get('france')[0];
  assert.equal(r.license_id, 'cc-by-4.0');
  assert.deepEqual(r.value.items.map((i) => i.label), ['refugees', 'asylum-seekers', 'stateless persons', 'refugees from this country, living abroad']);
  assert.equal(r.value.items[0].text, '650,000 (2025)');
});

test('Ember rows: generation shares by fuel, latest years, zero shares left out', async () => {
  const { rowsFrom } = await import('../scripts/refresh/ember.mjs');
  const rec = (Variable, Value, Year = '2025', Unit = '%') => ({ 'ISO 3 code': 'FRA', Year, Category: 'Electricity generation', Subcategory: 'Fuel', Variable, Unit, Value: String(Value) });
  const rows = rowsFrom([rec('Nuclear', 67.33), rec('Coal', 0), rec('Wind', 9.1), rec('Nuclear', 500, '2025', 'TWh'), rec('Nuclear', 65, '2024')]).get('france');
  assert.deepEqual(rows.map((r) => r.period), ['2025', '2024']);
  assert.deepEqual(rows[0].value.items, [{ label: 'nuclear', text: '67.3% of total generation (2025)' }, { label: 'wind', text: '9.1% of total generation (2025)' }]);
  const wide = (src, share, agg = 'False') => ({ Area: 'France', 'ISO 3 code': 'FRA', Year: '2025', 'Area type': 'Country or economy', 'Electricity source': src, 'Is aggregated source': agg, 'Share of generation (%)': String(share) });
  const w = rowsFrom([wide('Nuclear', 67.33), wide('Clean', 95, 'True'), wide('Other fossil', 1.2), wide('Hydro', '')]).get('france');
  assert.deepEqual(w[0].value.items.map((i) => i.label), ['other fossil fuels', 'nuclear']);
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

test('Leader corrections apply only while Wikidata still shows the person they replaced', async () => {
  const { applyCorrections } = await import('../scripts/refresh/wikidata-leaders.mjs');
  const cands = [{ entity_id: 'mexico', role: 'hog', person: 'Q1', name: 'Wrong Person', country: 'Q96' }];
  const fix = { entity_id: 'mexico', role: 'hog', replaces: 'Q1', name: 'Claudia Sheinbaum', office: 'President of Mexico', start: '2024-10-01', evidence: 'https://example.org' };
  assert.equal(applyCorrections(cands, [fix])[0].name, 'Claudia Sheinbaum');
  // Wikidata has since been edited: the correction no longer applies and the role goes back to review.
  assert.equal(applyCorrections([{ ...cands[0], person: 'Q2', name: 'Someone Else' }], [fix])[0].name, 'Someone Else');
  const { rows } = gate(cands, [], () => ({}), [fix]);
  const row = rows.get('mexico')[0];
  assert.equal(row.license_id, 'facts-cited');
  assert.equal(row.url, 'https://example.org');
  assert.match(row.note, /checked against the linked page/);
});

test('UN WPP rows: quoted CSV, thousands to people, no year after last year, projections labelled', async () => {
  const { parseCsv, rowsFor } = await import('../scripts/refresh/un-wpp.mjs');
  const last = new Date().getUTCFullYear() - 1;
  const csv = `ISO3_code,Location,Variant,Time,TPopulation1July,MedianAgePop,LEx\nTWN,"China, Taiwan Province of China",Medium,${last + 1},23000.1,46,81\nTWN,"China, Taiwan Province of China",Medium,${last},23112.793,45.5,80.9\nAIA,Anguilla,Medium,2023,15.8,38.2,77.1\nWLD,World,Medium,2023,8000000,30,73\n`;
  const recs = parseCsv(csv);
  assert.equal(recs[0].Location, 'China, Taiwan Province of China');
  const rows = rowsFor(recs, 2024);
  const tw = rows.get('taiwan');
  const pop = tw.find((r) => r.field_key === 'people.population');
  assert.equal(pop.value, 23112793);
  assert.equal(pop.period, String(last));
  assert.match(pop.note, /medium-variant figure/);
  assert.equal(pop.license_id, 'cc-by-3.0-igo');
  assert.ok(rows.get('anguilla').find((r) => r.field_key === 'people.median_age'));
  assert.ok(!rows.has('world'));
  const onlyAge = rowsFor(recs, 2024, { skip: new Set(['anguilla']) }).get('anguilla');
  assert.deepEqual([...new Set(onlyAge.map((r) => r.field_key))], ['people.median_age']);
});

test('Ember: a year that lost its main power source is left out', async () => {
  const { dropIncompleteYears } = await import('../scripts/refresh/ember.mjs');
  const years = (o) => new Map(Object.entries(o).map(([y, f]) => [y, new Map(Object.entries(f))]));
  const kept = (o) => [...dropIncompleteYears(years(o)).keys()];
  assert.deepEqual(kept({ 2022: { Hydro: 99.8, Solar: 0.2 }, 2023: { Hydro: 0, Solar: 99.6 }, 2024: { Solar: 99.7 } }), ['2022']);
  assert.deepEqual(kept({ 2022: { Gas: 67, 'Other Fossil': 7, Solar: 26 }, 2023: { Gas: 64, Solar: 36 } }), ['2022', '2023'], 'a small source may end');
});
