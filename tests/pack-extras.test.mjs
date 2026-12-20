// Add-ons of the Country Data Pack (scripts/pack-extras/, scripts/lib/data-pack-extras.mjs):
// parsers on small made-up samples in each source's format, so no network is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { fromCsl, fromUk, placeOf, typeOf } from '../scripts/pack-extras/sanctions.mjs';
import { eventRow, countryMonth } from '../scripts/pack-extras/conflict-events.mjs';
import { parseNotice, dollars } from '../scripts/pack-extras/arms-sales.mjs';
import { aggregate } from '../scripts/pack-extras/foreign-aid.mjs';
import { portRows, snake } from '../scripts/pack-extras/ports.mjs';
import { csvRows } from '../scripts/pack-extras/csv-stream.mjs';
import { groundingChunks, sanctionsByCountry } from '../scripts/lib/data-pack-extras.mjs';

test('streaming CSV reader handles quotes, commas and newlines across chunks', async () => {
  const text = 'a,b,c\n1,"x, ""y""",3\n2,"line\none",4\r\n';
  const chunks = [text.slice(0, 9), text.slice(9, 17), text.slice(17)];
  const rows = [];
  for await (const r of csvRows(Readable.from(chunks))) rows.push(r);
  assert.deepEqual(rows, [{ a: '1', b: 'x, "y"', c: '3' }, { a: '2', b: 'line\none', c: '4' }]);
});

test('screening entries leave out individuals and keep ships, IMO numbers and countries', () => {
  const csl = fromCsl([
    { _id: '1', source: 'Specially Designated Nationals (SDN) - Treasury Department', entity_number: '123', type: 'Vessel', name: 'SEA STAR', programs: 'IRAN', addresses: '', ids: 'Vessel Registration Identification, IMO 9123456', vessel_flag: 'Panama' },
    { _id: '2', source: 'Entity List (EL) - Bureau of Industry and Security', entity_number: '', type: 'Entity', name: 'Acme Optics', addresses: '1 Road, Shenzhen, , , CN; 2 Street, Moscow, , , RU', license_requirement: 'For all items subject to the EAR', start_date: '2024-05-01' },
    { _id: '3', source: 'Specially Designated Nationals (SDN) - Treasury Department', entity_number: '9', type: 'Individual', name: 'A PERSON' },
    { _id: '4', source: 'Entity List (EL) - Bureau of Industry and Security', entity_number: '', type: '', name: 'IVAN PETROV', addresses: 'Moscow, RU' },
    { _id: '5', source: 'Denied Persons List (DPL) - Bureau of Industry and Security', entity_number: '', type: '', name: 'WIDGETS INC.' },
  ]);
  assert.equal(csl.length, 2, 'people, blank-type names without an organization word and the Denied Persons List are left out');
  assert.equal(csl[0].imo, '9123456');
  assert.equal(csl[0].type, 'vessel');
  assert.equal(csl[1].countries, 'china;russia');
  assert.equal(csl[1].entry_id, 'us-entity-list-bureau-of-industry-and-security-2');
  assert.ok(csl.every((e) => e.license_id === 'public-domain-us-gov'));
  const uk = fromUk([
    'Report Date: 01-Dec-2026',
    'Last Updated,Unique ID,Name 6,Name 1,Name type,Regime Name,Designation Type,Address Country,IMO number,Current believed flag of ship,Date Designated',
    '01/12/2026,RUS0001,BLUE LINE SHIPPING,,Primary Name,Russia,Entity,Russia,,,01/03/2022',
    '01/12/2026,RUS0001,BLUE LINE LLC,,Alias,Russia,Entity,United Arab Emirates,,,01/03/2022',
    '01/12/2026,RUS0002,OCEAN QUEEN,,Primary Name,Russia,Ship,,9876543,Cameroon,05/05/2025',
    '01/12/2026,RUS0003,SMITH,JOHN,Primary Name,Russia,Individual,Russia,,,01/03/2022',
  ].join('\n'));
  assert.equal(uk.length, 2, 'the individual is left out');
  assert.equal(uk[0].name, 'BLUE LINE SHIPPING');
  assert.equal(uk[0].alt_names, 'BLUE LINE LLC');
  assert.equal(uk[0].countries, 'russia;united-arab-emirates');
  assert.equal(uk[1].imo, '9876543');
  assert.equal(uk[1].license_id, 'ogl-uk-3.0');
  const byC = sanctionsByCountry([...csl, ...uk]);
  assert.deepEqual(byC.find((r) => r.entity_id === 'russia' && r.authority === 'United Kingdom'), { entity_id: 'russia', authority: 'United Kingdom', type: 'organization', entries: 1 });
  assert.equal(placeOf('JP'), 'japan');
  assert.equal(typeOf('Ship'), 'vessel');
});

test('UCDP events map Gleditsch-Ward codes to places and add up by month', () => {
  const e = eventRow({ id: '42', year: '2024', type_of_violence: '1', country: 'Ukraine', country_id: '369', date_start: '2024-03-02 00:00:00.000', date_end: '2024-03-02', latitude: '48.5', longitude: '37.9', where_prec: '1', date_prec: '1', best: '12', low: '10', high: '20', deaths_civilians: '3', side_a: 'Government of Russia (Soviet Union)', side_b: 'Government of Ukraine' });
  assert.equal(e.entity_id, 'ukraine');
  assert.equal(e.violence_type, 'state-based');
  assert.equal(e.date_start, '2024-03-02');
  assert.equal(e.license_id, 'cc-by-4.0');
  const m = countryMonth([e, { ...e, event_id: 'ged-43', deaths_best: 5, deaths_civilians: 0 }]);
  assert.deepEqual(m, [{ entity_id: 'ukraine', month: '2024-03', violence_type: 'state-based', events: 2, deaths_best: 17, deaths_civilians: 3 }]);
});

test('arms sales notices give buyer, transmittal and value', () => {
  const text = `Transmittal No. 24-17 Notice of Proposed Issuance of Letter of Offer Pursuant to Section 36(b)(1) of the Arms Export Control Act, as amended (i) Prospective Purchaser: Government of Japan (ii) Total Estimated Value: Major Defense Equipment * $1.8 billion Other $.2 billion Total $2.0 billion Funding Source: National Funds (iii) Description and Quantity or Quantities of Articles or Services under Consideration for Purchase: Major Defense Equipment (MDE): Two hundred (200) AIM-120D missiles (iv) Military Department: Air Force`;
  const p = parseNotice(text);
  assert.equal(p.buyer, 'Japan');
  assert.equal(p.transmittal, '24-17');
  assert.equal(p.value_total_usd, 2e9);
  assert.equal(p.value_mde_usd, 1.8e9);
  assert.match(p.articles, /AIM-120D/);
  assert.equal(dollars('$350 million'), 350e6);
  assert.equal(dollars('$12,500,000'), 12.5e6);
});

test('foreign aid totals split peace and security and military assistance', async () => {
  const rows = [
    { 'Country Code': 'JOR', 'Fiscal Year': '2024', 'Transaction Type Name': 'Obligations', 'Current Dollar Amount': '100', 'US Category Name': 'Peace and Security', 'Funding Account Name': 'Foreign Military Financing Program', 'Managing Agency Acronym': 'STATE' },
    { 'Country Code': 'JOR', 'Fiscal Year': '2024', 'Transaction Type Name': 'Obligations', 'Current Dollar Amount': '50', 'US Category Name': 'Health', 'Funding Account Name': 'Global Health', 'Managing Agency Acronym': 'USAID' },
    { 'Country Code': 'JOR', 'Fiscal Year': '2024', 'Transaction Type Name': 'Obligations', 'Current Dollar Amount': '20', 'US Category Name': 'Peace and Security', 'Funding Account Name': 'Nonproliferation, Anti-Terrorism, Demining and Related Programs', 'Managing Agency Acronym': 'STATE' },
    { 'Country Code': 'WLD', 'Fiscal Year': '2024', 'Transaction Type Name': 'Obligations', 'Current Dollar Amount': '999' },
  ];
  assert.deepEqual(await aggregate(rows), [{ entity_id: 'jordan', fiscal_year: 2024, transaction_type: 'obligations', total_usd: 170, peace_security_usd: 120, military_usd: 100 }]);
});

test('ports keep every source column and find their country', () => {
  const [p] = portRows([{ 'World Port Index Number': '45230', 'Main Port Name': 'Yokohama', 'UN/LOCODE': 'JP YOK', 'Country Code': 'Japan', 'Channel Depth (m)': '16', Latitude: '35.45', Longitude: '139.65' }]);
  assert.equal(p.port_id, 'wpi-45230');
  assert.equal(p.entity_id, 'japan');
  assert.equal(p.channel_depth_m, '16');
  assert.equal(snake('Liquified Natural Gas Terminal Depth (m)'), 'liquified_natural_gas_terminal_depth_m');
});

test('grounding passages cite every fact', () => {
  const latest = [
    { row_id: 'r1', entity_id: 'japan', entity_name: 'Japan', category: 'people', audience: 'general', field_key: 'people.population', field_label: 'Population', value_num: 123366734, unit: 'people', period: '2025', source_id: 'wb-wdi', license_id: 'cc-by-4.0', url: 'u1' },
    { row_id: 'r2', entity_id: 'japan', entity_name: 'Japan', category: 'people', audience: 'general', field_key: 'people.languages', field_label: 'Languages', value_num: null, value_text: 'Japanese', unit: null, period: null, source_id: 'cia-factbook-final', license_id: 'public-domain-us-gov', url: null },
  ];
  const [c] = groundingChunks(latest, { sources: new Map([['wb-wdi', { short_name: 'World Bank' }]]), categories: [{ id: 'people', title: 'People and society' }], noAttribution: new Set(['public-domain-us-gov']) });
  assert.equal(c.title, 'Japan: People and society');
  assert.match(c.text, /Population: 123\.37 million people \(2025\) \[1: World Bank\]/);
  assert.match(c.text, /Languages: Japanese \[2: cia-factbook-final\]/);
  assert.equal(JSON.parse(c.citations).length, 2);
  assert.equal(c.attribution_required, true);
  assert.equal(c.url, 'https://diplomatica.io/country/japan/');
});

// ---- Reference add-on (second wave) ------------------------------------------------
import { sqlTuples, entityByGec } from '../scripts/pack-extras/factbook-history.mjs';
import { advisoryRows, membershipRows, regionHolidayRows, airportRows } from '../scripts/lib/data-pack-reference.mjs';

test('Factbook archive SQL tuples: quotes, NULLs, numbers and multi-line strings', () => {
  const sql = "INSERT INTO T (a, b, c)\nVALUES\n  (1, N'It''s here', NULL),\n  (2, N'line one\nline two, with (parens)', 3.5);\nGO\n";
  assert.deepEqual([...sqlTuples(sql)], [[1, "It's here", null], [2, 'line one\nline two, with (parens)', 3.5]]);
  assert.equal(entityByGec([{ id: 'germany', gec: 'GM' }]).get('GM'), 'germany');
});

test('advisory history keeps only resale-safe issuers', () => {
  const rows = advisoryRows([{ entity_id: 'x', snapshots: [
    { issuer: 'us', level_native: 2, level_norm: 2, retrieved_at: '2026-12-15', issued_at: '2026-11-01', source_id: 'us-state-travel', license_id: 'public-domain-us-gov' },
    { issuer: 'de', level_native: 1, level_norm: 1, retrieved_at: '2026-12-15', source_id: 'de-aa', license_id: 'aa-terms' },
  ] }], (id) => id === 'public-domain-us-gov');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].issuer, 'us');
  assert.equal(rows[0].regional, false);
});

test('memberships only for groups whose count matches the official count', () => {
  const groups = [{ slug: 'a', name: 'A', expected: '2', joined: [{ id: 'p', evidence: 'https://example.org' }] }, { slug: 'b', name: 'B', expected: '3' }];
  const obs = [{ entity_id: 'p', value: { items: [{ slug: 'a', since: '2000-01-01' }, { slug: 'b' }] } }, { entity_id: 'q', value: { items: [{ slug: 'a', since: '1999-01-01' }] } }];
  const rows = membershipRows(groups, obs);
  assert.deepEqual(rows.map((r) => [r.group_slug, r.entity_id]), [['a', 'q'], ['a', 'p']]);
  assert.equal(rows[1].evidence, 'https://example.org');
});

test('regional holidays: added, removed and weekend-only regions', () => {
  const rows = regionHolidayRows([{ entity_id: 'm', iso2: 'MY', source_id: 'public-holidays', license_id: 'mit', subdivisions: [
    { code: '01', name: 'One', iso_3166_2: 'MY-01', add: [{ date: '2025-03-01', name: 'Day', holiday_id: 'd' }], remove: [{ date: '2025-05-01', name: 'Gone', holiday_id: 'g' }] },
    { code: '02', name: 'Two', iso_3166_2: 'MY-02', weekend: [5, 6], add: [], remove: [] },
  ] }]);
  assert.deepEqual(rows.map((r) => [r.region_code, r.change]), [['MY-01', 'add'], ['MY-01', 'remove'], ['MY-02', 'weekend']]);
  assert.equal(rows[2].weekend, '5;6');
  assert.equal(airportRows({ places: { z: { airports: [{ ident: 'ZZZZ', name: 'Z', type: 'large', lat: 1, lon: 2 }] } } })[0].latitude, 1);
});
