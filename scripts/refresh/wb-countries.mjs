#!/usr/bin/env node
// Refreshes data/codes/wb-countries.json: the World Bank's region, income group and
// lending type for every economy, from the World Bank country API
// (https://api.worldbank.org/v2/country, no key, CC BY 4.0). The bulk data pack's
// country code table (scripts/lib/data-pack.mjs) reads it for its wb_region,
// wb_income_group and wb_lending_type columns. Aggregates (regions, income groups)
// are left out. Income groups change each 1 July, so a monthly run is enough.
//
//   npm run refresh:wb-countries   (run where api.worldbank.org is reachable,
//                                   e.g. the "Refresh data" GitHub Action)

import { getJson, entityByIso3, writeJson, TODAY } from './lib.mjs';

const URL = 'https://api.worldbank.org/v2/country?format=json&per_page=500';
const [meta, list] = await getJson(URL);
if (!Array.isArray(list) || list.length < 200) throw new Error(`World Bank country list looks wrong: ${meta?.total ?? '?'} rows`);

const countries = list
  .filter((c) => c.region?.value && c.region.value !== 'Aggregates')
  .map((c) => ({
    iso3: c.id,
    entity_id: entityByIso3.get(c.id) ?? null,
    wb_name: c.name,
    wb_region: c.region.value.trim(),
    wb_income_group: c.incomeLevel?.value?.trim() || null,
    wb_lending_type: c.lendingType?.value && c.lendingType.value !== 'Not classified' ? c.lendingType.value.trim() : null,
  }))
  .sort((a, b) => a.iso3.localeCompare(b.iso3));

writeJson('data/codes/wb-countries.json', {
  source: 'World Bank country classifications (api.worldbank.org/v2/country)',
  url: 'https://datahelpdesk.worldbank.org/knowledgebase/articles/906519-world-bank-country-and-lending-groups',
  license_id: 'cc-by-4.0',
  retrieved_at: TODAY,
  countries,
});
console.log(`wb-countries: ${countries.length} economies, ${countries.filter((c) => c.entity_id).length} matched to entities`);
