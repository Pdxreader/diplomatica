// Reads the repository and assembles every table of the Country Data Pack in memory
// (the pure table logic is in data-pack.mjs). Used by scripts/build-data-pack.mjs, which
// writes the files, and by the site, which publishes the pack's free schema
// (/bulk-data-license-datapackage.json) and the row counts on /bulk-data-license/.
// Run from the repository root (data.js reads paths relative to the working directory).

import fs from 'node:fs';
import path from 'node:path';
import { getEntities, getFields, getSources, getLicenses, resolveFieldKey, CATEGORIES, SITE } from '../../src/lib/data.js';
import { exportable } from './export.mjs';
import { extraTables, EXTRA_SOURCES } from './data-pack-extras.mjs';
import { referenceTables, referenceSource } from './data-pack-reference.mjs';
import { businessTables, BUSINESS_SOURCES } from './data-pack-business.mjs';
import {
  tagRows, countryTable, tldOf, fieldCatalog, latestTable, wideFields, latestWide, countryYear, regionalTable, businessDays,
  columnType as columnTypeOf, NO_ATTRIBUTION, OBS_COLUMNS, COUNTRY_COLUMNS, FIELD_COLUMNS, LATEST_COLUMNS, REGIONAL_COLUMNS, BUSINESS_DAY_COLUMNS, CHANGE_COLUMNS, SCHEMA_VERSION,
} from './data-pack.mjs';

const ROOT = process.cwd();
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const maybeJson = (p) => (fs.existsSync(path.join(ROOT, p)) ? readJson(p) : null);

function allRows() {
  const rows = [];
  for (const s of getSources().values()) {
    const base = path.join('datasets', s.dir);
    if (fs.existsSync(path.join(ROOT, base, 'observations.json'))) rows.push(...readJson(`${base}/observations.json`));
    const dir = path.join(ROOT, base, 'observations');
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) rows.push(...readJson(`${base}/observations/${f}`));
  }
  return rows;
}

// Plain-language meaning of each column, for datapackage.json and the README.
export const DESCRIBE = {
  row_id: 'Stable id of the row (hash of place, field, period and source); the same fact keeps the same id in every release',
  entity_id: 'Diplomatica place id (joins countries.entity_id)', entity_name: 'Place name in English', name: 'Place name in English',
  iso3: 'ISO 3166-1 alpha-3 code', iso2: 'ISO 3166-1 alpha-2 code', iso_numeric: 'ISO 3166-1 numeric code', un_m49: 'UN M49 area code',
  cia_gec: 'CIA World Factbook (GEC) code', kind: 'sovereign, dependency, disputed, ocean, world or other', parent_id: 'Sovereign state a dependency belongs to',
  name_official: 'Official long name', name_local: 'Name in the local language(s)', continent: 'Continent', cia_region: 'CIA World Factbook region',
  wb_region: 'World Bank region', wb_income_group: 'World Bank income group', wb_lending_type: 'World Bank lending category',
  currency_codes: 'ISO 4217 currency codes in use, separated by ;', internet_tld: 'Country-code internet domain', capital: 'Capital city',
  latitude: 'Latitude of the centre point', longitude: 'Longitude of the centre point',
  field_key: 'Field key, category.field_name; never renamed (joins fields.key)', key: 'Field key, category.field_name; never renamed',
  field_label: 'Field name in English', label: 'Field name in English', category: 'Topic group of the field', category_title: 'Topic group name',
  tags: 'Topic tags, separated by ;', audience: '"general", or "security" for military, conflict, sanctions, terrorism, risk and cross-border facts',
  value_num: 'The value as a number, where there is one', value_text: 'The value as published, where it is not a single number',
  unit: 'Unit of value_num, one spelling per unit', period: 'Period the value describes (year, fiscal year, month or date)',
  period_year: 'First year of the period', period_type: 'year, fiscal_year, quarter, month, date, other or none',
  value_kind: 'official (reported by the publisher), estimate, forecast, derived (calculated by Diplomatica from cited inputs) or compiled (CIA Factbook text)',
  is_latest: 'True for the newest value of this place and field in the pack', is_stale: 'True when the newest value is more than five years old',
  diverges_from: 'Other sources whose value for the same place, field and year differs by more than 25%, separated by ;',
  source_id: 'Source id (joins sources.id)', license_id: 'License id (see LICENSES.md)', attribution_required: 'True when the license asks you to credit the source',
  as_of: 'Date the publisher states for the value', retrieved_at: 'Date Diplomatica last fetched the value', note: 'Publisher or Diplomatica note',
  url: 'Link to the value at the publisher', description: 'What the field measures', value_type: 'number, text or mixed', numeric_rows: 'Rows with a number',
  rankable: 'True when countries are ranked on this field', higher_is: 'Whether a higher value is better, worse or neutral', places: 'Places with at least one value',
  rows: 'Rows in the pack', first_year: 'Earliest year with a value', last_year: 'Latest year with a value', sources: 'Source ids, separated by ;',
  license_ids: 'License ids, separated by ;', update_schedule: 'How often the sources publish and Diplomatica checks them',
  rank: 'Rank among sovereign states, highest value first', rank_of: 'Number of sovereign states ranked', percentile: 'Percentile among sovereign states (100 = highest)',
  per_person: 'Value divided by the latest population in the pack', per_person_unit: 'Unit of per_person',
  year: 'Calendar year', group_type: 'world, continent, cia_region, wb_region or wb_income_group', group: 'Group name', countries: 'Sovereign states with a value',
  mean: 'Average of the countries\' latest values', median: 'Median of the countries\' latest values', min: 'Lowest value', max: 'Highest value',
  total: 'Sum of the values, only for units that add up (money, tonnes, people, deaths, area)', latest_year: 'Newest year among the values',
  date: 'Calendar date', weekday: 'Day of the week', is_weekend: 'True on the weekly rest days', is_holiday: 'True on public holidays and days off',
  is_working_day: 'True on ordinary working days, including make-up working days', day_kind: 'workday, weekend, holiday, observed, bridge or makeup_workday',
  holiday_name: 'Holiday name in English', local_name: 'Holiday name in the local language', status: 'predicted (from rules) or confirmed (by an official notice)',
  change: 'added, changed or removed', old_value: 'Value in the previous release', new_value: 'Value in this release',
  entry_id: 'Stable id of the list entry', list: 'List the entry is on', authority: 'Government that keeps the list', type: 'organization, vessel or aircraft',
  alt_names: 'Other names and spellings, separated by ;', programs: 'Sanctions programs or regimes', countries: 'Places of the entry\'s addresses (entity ids, separated by ;)',
  addresses: 'Addresses as listed', imo: 'IMO ship number', vessel_flag: 'Flag of the ship', vessel_type: 'Type of ship', call_sign: 'Radio call sign', gross_tonnage: 'Gross tonnage',
  listed_on: 'Date listed', license_requirement: 'Export license requirement (BIS lists)', license_policy: 'Export license review policy (BIS lists)', federal_register_notice: 'Federal Register citation',
  source_url: 'Official list', entries: 'Number of list entries', event_id: 'UCDP event id', date_start: 'First day of the event', date_end: 'Last day of the event',
  violence_type: 'state-based, non-state or one-sided', conflict_name: 'Conflict', dyad_name: 'The two sides', side_a: 'First side', side_b: 'Second side', adm_1: 'Province or state', adm_2: 'District',
  place: 'Place name', location_precision: 'UCDP location precision (1 = exact place, 7 = country)', date_precision: 'UCDP date precision (1 = exact day, 5 = within a year)',
  deaths_best: 'Best estimate of deaths', deaths_low: 'Low estimate of deaths', deaths_high: 'High estimate of deaths', deaths_civilians: 'Civilian deaths (best estimate)',
  month: 'Calendar month (YYYY-MM)', events: 'Number of events', notice_id: 'Federal Register document id', published: 'Publication date', buyer: 'Buying government as named in the notice',
  transmittal: 'DSCA transmittal number', value_total_usd: 'Estimated total value, US dollars', value_mde_usd: 'Estimated value of major defense equipment, US dollars', articles: 'Equipment and services named in the notice',
  fiscal_year: 'US fiscal year', transaction_type: 'obligations or disbursements', total_usd: 'All US foreign assistance, current US dollars', peace_security_usd: 'Peace and security assistance, current US dollars',
  military_usd: 'Military assistance (FMF, IMET, peacekeeping, Defense-managed), current US dollars', chunk_id: 'Stable id of the passage', title: 'Passage title', text: 'Passage text with numbered citations',
  facts: 'Facts in the passage', source_ids: 'Sources cited, separated by ;', citations: 'JSON list of citations: n, row_id, field_key, period, source_id, license_id, url', tokens_est: 'Rough token count (characters / 4)',
  port_id: 'Stable id of the port (World Port Index number)',
  issuer: 'Government that issued the advisory (us, uk, ca, jp, nl, nz, fr, tw)', issued_at: 'Date the issuer last changed or reissued the advice', retrieved_at: 'Date we recorded it',
  level_native: 'Level on the issuer\'s own scale', level_norm: 'Common level, 1 (normal precautions) to 4 (do not travel)', regional: 'True when the level applies to part of the country only', level_text: 'The issuer\'s wording of the level',
  ident: 'OurAirports identifier', iata: 'IATA code', icao: 'ICAO code', scheduled: 'Has scheduled passenger flights', city: 'City served', region: 'ISO 3166-2 region',
  elevation_ft: 'Elevation, feet', runway_ft: 'Longest runway, feet', group_slug: 'Group id', group_name: 'Group short name', group_full_name: 'Group full name', group_kind: 'Kind of group (military, economic, political, regional)',
  member_since: 'Date the member joined (accession or signature, as recorded)', checked_count: 'Official member count the list was checked against', evidence: 'Official source for a corrected join date',
  region_code: 'ISO 3166-2 code of the state or province', region_name: 'State or province', change: 'add (regional holiday), remove (national holiday not kept) or weekend', holiday_id: 'Stable holiday id',
  weekend: 'Regional weekend days where different (ISO weekday numbers, 1 = Monday, separated by ;)', status: 'predicted or confirmed by an official notice', release: 'Calendar library release used',
  cia_code: 'CIA World Factbook (GEC) code in that edition', edition: 'Factbook edition year', field: 'Field name, made consistent across editions', field_original: 'Field name as printed in that edition', content: 'Field text as published',
  mineral_id: 'Stable id of the row', country_name: 'Country name as published', commodity: 'Mineral', us_critical_mineral: 'True when the mineral is on the 2025 US critical minerals list', measure: 'production, capacity or reserves', measured_as: 'What exactly is measured, in USGS\'s words (for example mine or refinery production)',
  value_tonnes: 'The value in metric tonnes, where the unit is a weight', world_share_pct: 'Share of the world total USGS reports, percent (calculated by Diplomatica)',
  lei: 'Legal Entity Identifier', name_latin: 'Name in Latin letters, where the legal name uses another script', legal_entity_id: 'Place of the registered address (entity_id is the place of the headquarters)', jurisdiction: 'Legal jurisdiction (ISO 3166 code)',
  legal_form_code: 'Legal form (ISO 20275 code)', registry_code: 'Local business register (GLEIF registration authority code)', registry_number: 'Number in the local business register', founded: 'Date the entity was created', registration_status: 'State of the LEI record: issued (current), lapsed (not renewed) or other', updated_at: 'Date the LEI record was last updated',
  direct_parent_lei: 'LEI of the direct parent, where reported', ultimate_parent_lei: 'LEI of the ultimate parent, where reported', foreign_owned: 'True when a reported parent is in another place; blank when no parent is known',
  child_lei: 'LEI of the owned or managed entity', parent_lei: 'LEI of the parent, manager or head office', relationship: 'direct_parent, ultimate_parent, fund_manager, umbrella_fund, master_fund or head_office', child_entity_id: 'Place of the child', parent_entity_id: 'Place of the parent', cross_border: 'True when the two sides are in different places', start_date: 'Date the relationship began',
  legal_entities: 'Active entities with an LEI', companies: 'Companies and other general entities', funds: 'Investment funds', branches: 'Branches of foreign companies', public_bodies: 'Government entities and international organizations', current_records: 'Entities whose LEI record is up to date', with_known_parent: 'Entities that report a parent with an LEI', foreign_owned_entities: 'Entities with a reported parent in another place', owned_abroad: 'Entities in other places with a reported parent here',
  index_name: 'Name of the index', score_key: 'Stable key of the score', edition_name: 'Edition the value comes from; do not mix editions',
  download_median_mbps: 'Median download speed, Mbit/s', download_slow_mbps: 'Download speed of the slowest tenth of tests (10th percentile), Mbit/s', download_fast_mbps: 'Download speed of the fastest tenth of tests (90th percentile), Mbit/s', upload_median_mbps: 'Median upload speed, Mbit/s',
  latency_median_ms: 'Median latency, milliseconds', latency_slow_ms: 'Latency at the slowest tenth of tests, milliseconds', loss_median_pct: 'Median packet loss, percent', download_tests: 'Number of download tests', upload_tests: 'Number of upload tests', enough_tests: 'True when there were at least 100 tests of each kind',
  id: 'Source id', publisher: 'Publisher', dataset: 'Dataset name', license_name: 'License name', license_url: 'License text', cadence: 'How often the source publishes',
};

export const SOURCE_COLUMNS = ['id', 'publisher', 'dataset', 'url', 'license_id', 'license_name', 'license_url', 'cadence', 'rows'];

// Every table of the pack. `previous` (optional) is the observations of the last release,
// for the change file.
export function assemblePack({ buildDate = new Date().toISOString().slice(0, 10), withBusinessDays = true, withExtras = true } = {}) {
  const licenses = getLicenses();
  const sources = getSources();
  const entities = getEntities();
  const fields = getFields();
  const raw = allRows().map((r) => ({ ...r, field_key: resolveFieldKey(r.field_key) ?? r.field_key }));
  const { kept, refused } = exportable(raw, licenses);
  const known = new Set(entities.map((e) => e.id));
  const rows = kept.filter((r) => known.has(r.entity_id));

  const observations = tagRows(rows, { entities, fields, sources, licenses, buildYear: Number(buildDate.slice(0, 4)) });

  // Country code table: web domain from the CIA Factbook field (public domain, in the pack).
  const tlds = new Map(observations.filter((r) => r.field_key === 'communications.internet_country_code' && r.is_latest).map((r) => [r.entity_id, tldOf(r.value_text)]));
  const wb = maybeJson('data/codes/wb-countries.json');
  const currencies = maybeJson('data/currencies.json')?.currencies ?? [];
  const countries = countryTable(entities, { currencies, wb: wb?.countries ?? [], tlds });

  const catalog = fieldCatalog(observations, { fields, sources, categories: CATEGORIES });
  const latest = latestTable(observations, { countries, fields: catalog });
  const wideKeys = wideFields(latest);
  const wide = latestWide(latest, countries, wideKeys);
  const panel = countryYear(observations);
  const regional = regionalTable(latest, countries, wideKeys);

  const used = new Map();
  for (const r of observations) used.set(r.source_id, (used.get(r.source_id) ?? 0) + 1);
  const sourceRows = [...used].map(([id, n]) => {
    const s = sources.get(id) ?? {};
    const lic = licenses.get(s.license_id) ?? {};
    return { id, publisher: s.publisher ?? id, dataset: s.dataset ?? null, url: s.url ?? null, license_id: s.license_id ?? null, license_name: lic.name ?? null, license_url: lic.url ?? null, cadence: s.cadence ?? null, rows: n };
  }).sort((a, b) => b.rows - a.rows || a.id.localeCompare(b.id));

  let calendars = [];
  if (withBusinessDays) {
    const dir = path.join(ROOT, 'datasets/public-holidays/calendar');
    if (fs.existsSync(dir)) calendars = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readJson(`datasets/public-holidays/calendar/${f}`)).filter((c) => licenses.get(c.license_id)?.commercial === 'yes');
  }
  const days = withBusinessDays ? businessDays(calendars) : [];

  const tables = [
    { name: 'countries', file: 'countries', columns: COUNTRY_COLUMNS, rows: countries, primaryKey: ['entity_id'], title: 'Country code lookup', description: 'One row per place with every code we hold: ISO, UN M49, CIA, World Bank region and income group, continent, currencies, web domain, capital and centre point.' },
    { name: 'fields', file: 'fields', columns: FIELD_COLUMNS, rows: catalog, primaryKey: ['key'], title: 'Field catalog', description: 'One row per field: definition, unit, topic tags, audience, coverage, sources, licenses and update schedule.' },
    { name: 'sources', file: 'sources', columns: SOURCE_COLUMNS, rows: sourceRows, primaryKey: ['id'], title: 'Sources', description: 'Publisher, dataset, license and update schedule of each source in the pack.' },
    { name: 'observations', file: 'observations', columns: OBS_COLUMNS, rows: observations, primaryKey: ['row_id'], foreignKeys: ['entity_id', 'field_key', 'source_id'], title: 'Observations', description: 'Every fact in the pack, one row per place, field, period and source, with topic tags, audience and quality flags.', jsonl: true },
    { name: 'latest', file: 'latest', columns: LATEST_COLUMNS, rows: latest, primaryKey: ['row_id'], foreignKeys: ['entity_id', 'field_key', 'source_id'], title: 'Latest values', description: 'The newest value per place and field, with rank and percentile among sovereign states and per-person figures.' },
    { name: 'latest_wide', file: 'latest-wide', columns: ['entity_id', 'name', 'iso3', 'kind', 'continent', 'wb_income_group', ...wideKeys], numericKeys: wideKeys, rows: wide, primaryKey: ['entity_id'], foreignKeys: ['entity_id'], title: 'Latest values, one row per place', description: `One row per place and one column per numeric field covered for 50 or more places (${wideKeys.length} fields). Spreadsheet-ready; periods and sources are in latest.` },
    { name: 'country_year', file: 'country-year', columns: ['entity_id', 'entity_name', 'iso3', 'year', ...panel.keys], numericKeys: panel.keys, rows: panel.rows, primaryKey: ['entity_id', 'year'], foreignKeys: ['entity_id'], title: 'Country by year panel', description: `One row per place and year, one column per annual numeric field (${panel.keys.length} fields), each series from a single source.` },
    { name: 'regional_averages', file: 'regional-averages', columns: REGIONAL_COLUMNS, rows: regional, primaryKey: ['group_type', 'group', 'field_key'], foreignKeys: ['field_key'], title: 'Regional averages', description: 'Count, mean, median, lowest, highest and (where values add up) total of the latest values of sovereign states, by world, continent, region, World Bank region and income group.' },
    ...(withBusinessDays ? [{ name: 'business_days', file: 'business-days', columns: BUSINESS_DAY_COLUMNS, rows: days, primaryKey: ['entity_id', 'date'], foreignKeys: ['entity_id'], title: 'Business days', description: 'Every day of each national calendar (2025 to 2028): weekend, public holiday, day off or make-up working day.' }] : []),
  ];
  // Add-ons (scripts/lib/data-pack-extras.mjs): each needs its raw file in exports/raw/, except
  // the AI grounding passages, which are written from the latest values.
  if (withExtras) {
    const extras = [...extraTables({ latest, sources, categories: CATEGORIES, site: SITE, noAttribution: NO_ATTRIBUTION }), ...referenceTables({ commercialOk: (id) => licenses.get(id)?.commercial === 'yes' }), ...businessTables({ entities, noAttribution: NO_ATTRIBUTION })];
    tables.push(...extras);
    const srcTable = tables.find((t) => t.name === 'sources');
    for (const x of extras) for (const id of new Set(x.rows.map((r) => r.source_id).filter(Boolean))) {
      const s = EXTRA_SOURCES[id] ?? BUSINESS_SOURCES[id] ?? referenceSource(id);
      const have = srcTable.rows.find((r) => r.id === id);
      if (have || !s) continue;
      const lic = licenses.get(s.license_id) ?? {};
      srcTable.rows.push({ id, publisher: s.publisher, dataset: s.dataset, url: s.url, license_id: s.license_id, license_name: lic.name ?? null, license_url: lic.url ?? null, cadence: s.cadence, rows: x.rows.reduce((a, r) => a + (r.source_id === id), 0) });
    }
  }
  return { buildDate, tables, refused, licenses, sources, schemaVersion: SCHEMA_VERSION, changeColumns: CHANGE_COLUMNS, site: SITE };
}

// Frictionless Data Package descriptor (https://specs.frictionlessdata.io/data-package/).
// `files` maps a table to its written files ({ path, bytes, hash }); without it (the free
// schema on the website) resources list paths and row counts only.
export function datapackage(pack, { version, files = null } = {}) {
  const { tables, licenses } = pack;
  const fk = { entity_id: ['countries', 'entity_id'], field_key: ['fields', 'key'], source_id: ['sources', 'id'] };
  const usedLic = new Set(tables.find((t) => t.name === 'observations').rows.map((r) => r.license_id));
  return {
    profile: 'tabular-data-package',
    name: 'diplomatica-country-data-pack',
    title: 'Diplomatica Country Data Pack',
    description: 'Cited country facts that allow commercial reuse without conditions, organized into ready-to-use tables: codes, field catalog, every observation with tags and quality flags, latest values with ranks and per-person figures, a country-by-year panel, regional averages and business-day calendars.',
    version, created: `${pack.buildDate}T00:00:00Z`, homepage: `${pack.site}/bulk-data-license/`,
    schema_version: pack.schemaVersion,
    contributors: [{ title: 'Diplomatica Factbook', path: pack.site, role: 'publisher' }],
    licenses: [...usedLic].sort().map((id) => ({ name: id, title: licenses.get(id)?.name ?? id, path: licenses.get(id)?.url ?? undefined })),
    sources: tables.find((t) => t.name === 'sources').rows.map((s) => ({ title: `${s.publisher}${s.dataset ? `: ${s.dataset}` : ''}`, path: s.url ?? undefined })),
    resources: tables.map((t) => {
      const numeric = new Set(t.numericKeys ?? []);
      const f = files?.[t.name];
      return {
        name: t.name, title: t.title, description: t.description, profile: 'tabular-data-resource',
        path: f?.path ?? `${t.file}.csv`, format: 'csv', mediatype: 'text/csv', encoding: 'utf-8',
        ...(f ? { bytes: f.bytes, hash: `sha256:${f.hash}` } : {}),
        rows: t.rows.length,
        schema: {
          fields: t.columns.map((c) => ({ name: c, type: columnTypeOf(c, numeric), description: numeric.has(c) ? `Value of field ${c} (see fields.csv)` : DESCRIBE[c] ?? undefined })),
          primaryKey: t.primaryKey,
          ...(t.foreignKeys ? { foreignKeys: t.foreignKeys.map((c) => ({ fields: c, reference: { resource: fk[c][0], fields: fk[c][1] } })) } : {}),
          missingValues: [''],
        },
      };
    }),
  };
}
