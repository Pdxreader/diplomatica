// OpenAPI 3.1 description of the static JSON API, for Custom GPT actions, API directories and code generators.
import { SITE, getEntities, publicFields, CATEGORIES } from '../../lib/data.js';
import { CONTACT_EMAIL } from '../../lib/seo.js';

const fact = {
  type: 'object',
  description: 'One fact with its source, license, period and citation.',
  properties: {
    entity: { type: 'string' }, field: { type: 'string' }, label: { type: 'string' },
    value: { description: 'Text, list or object as published by the source.' },
    value_num: { type: ['number', 'null'] }, unit: { type: ['string', 'null'] }, period: { type: ['string', 'null'] },
    as_of: { type: ['string', 'null'] }, retrieved_at: { type: ['string', 'null'] }, method: { type: ['string', 'null'] }, note: { type: ['string', 'null'] },
    source: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, url: { type: 'string' } } },
    license: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, url: { type: 'string' }, commercial: { type: 'string' } } },
    cite: { type: 'string', description: 'Ready-made citation. Quote it, with the period, when using the fact.' },
    url: { type: 'string', description: 'Permanent web address of the fact.' },
  },
};
const ok = (description, schema) => ({ 200: { description, content: { 'application/json': { schema } } }, 404: { description: 'Unknown id or key' } });
const idParam = { name: 'id', in: 'path', required: true, description: 'Entity id from /v1/entities.json, e.g. "france" or "united-states".', schema: { type: 'string' } };
const keyParam = { name: 'key', in: 'path', required: true, description: 'Field key from /v1/fields.json, e.g. "people.population".', schema: { type: 'string' } };

const TAGS = [
  ['Countries', 'Countries, territories and oceans, with all their current facts'],
  ['Fields', 'The field catalog, one field for every country, and rankings'],
  ['Comparisons', 'Curated country vs country comparisons'],
  ['Changes', 'Freshness, changed values and the World Monitor event feed'],
  ['Security', 'Risk snapshot and sanctions programs by country'],
  ['Finance', 'Currencies, central bank reference rates and crypto guides'],
  ['Travel', 'Airports by country'],
  ['Reference', 'Sources and licenses'],
];
const TAG_OF = {
  listEntities: 'Countries', getEntity: 'Countries', listFields: 'Fields', getField: 'Fields', rankCountries: 'Fields',
  getFreshness: 'Changes', listChanges: 'Changes', worldMonitor: 'Changes', listSources: 'Reference', listLicenses: 'Reference',
  riskSnapshot: 'Security', sanctionsByCountry: 'Security', listCurrencies: 'Finance', getCurrency: 'Finance', currencyHistory: 'Finance',
  listCryptoGuides: 'Finance', airportsByCountry: 'Travel', getAirports: 'Travel', listComparisons: 'Comparisons', getComparison: 'Comparisons',
};

export function GET() {
  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'Diplomatica Factbook API',
      version: '1.0.0',
      description: `Free, read-only JSON about ${getEntities().length} countries, territories and oceans across ${publicFields().length} fields, the open successor to the CIA World Factbook. No key. Every fact carries source, license, period and a citation. Files are static and cached for an hour.`,
      contact: { name: 'Diplomatica', url: `${SITE}/contact/`, email: CONTACT_EMAIL },
      'x-logo': { url: `${SITE}/icon-512.png`, altText: 'Diplomatica Factbook' },
      termsOfService: `${SITE}/terms/`,
    },
    servers: [{ url: SITE }],
    externalDocs: { description: 'API guide and bulk downloads', url: `${SITE}/data/` },
    tags: TAGS.map(([name, description]) => ({ name, description })),
    paths: {
      '/v1/entities.json': { get: { operationId: 'listEntities', summary: 'List all countries, territories and oceans with ids, ISO codes, capital and population', responses: ok('Entity list', { type: 'object', properties: { count: { type: 'integer' }, data: { type: 'array', items: { type: 'object' } } } }) } },
      '/v1/entities/{id}.json': { get: { operationId: 'getEntity', summary: 'All current facts about one country, grouped by category', parameters: [idParam], responses: ok('Entity with facts', { type: 'object', properties: { entity: { type: 'object' }, url: { type: 'string' }, facts: { type: 'object', description: `Keys are categories: ${CATEGORIES.map((c) => c.id).join(', ')}.`, additionalProperties: { type: 'array', items: { $ref: '#/components/schemas/Fact' } } }, sources: { type: 'array', items: { type: 'object' } } } }) } },
      '/v1/fields.json': { get: { operationId: 'listFields', summary: 'The field catalog: keys, labels, units, categories, whether rankable', responses: ok('Field list', { type: 'object', properties: { count: { type: 'integer' }, data: { type: 'array', items: { type: 'object' } } } }) } },
      '/v1/fields/{key}.json': { get: { operationId: 'getField', summary: 'One field for every country', parameters: [keyParam], responses: ok('Field values', { type: 'object', properties: { field: { type: 'object' }, data: { type: 'array', items: { $ref: '#/components/schemas/Fact' } } } }) } },
      '/v1/fields/{key}/ranking.json': { get: { operationId: 'rankCountries', summary: 'Sovereign states ranked by a numeric field, highest first', parameters: [keyParam], responses: ok('Ranking', { type: 'object', properties: { field: { type: 'object' }, count: { type: 'integer' }, data: { type: 'array', items: { allOf: [{ $ref: '#/components/schemas/Fact' }, { type: 'object', properties: { rank: { type: 'integer' } } }] } } } }) } },
      '/v1/freshness.json': { get: { operationId: 'getFreshness', summary: 'Every source behind country pages with its coverage, newest period, median year and last check', responses: ok('Freshness', { type: 'object' }) } },
      '/v1/changes.json': { get: { operationId: 'listChanges', summary: 'The latest values on country pages that a newer or revised figure replaced, with both values, periods, sources and licenses', responses: ok('Changes', { type: 'object' }) } },
      '/v1/monitor.json': { get: { operationId: 'worldMonitor', summary: 'World Monitor events, newest first: leader changes, travel advisory changes, sanctions updates, new sources and data refreshes, each with the changes behind it (both values, periods, sources and licenses)', responses: ok('Monitor events', { type: 'object' }) } },
      '/v1/sources.json': { get: { operationId: 'listSources', summary: 'Every source with publisher, dataset, URL and license', responses: ok('Sources', { type: 'object' }) } },
      '/v1/risk.json': { get: { operationId: 'riskSnapshot', summary: 'Country risk snapshot: conflict, political stability, rule of law, corruption and US/UK travel advisories, each banded by a published rule with its sources', responses: ok('Risk snapshot', { type: 'object' }) } },
      '/v1/currencies.json': { get: { operationId: 'listCurrencies', summary: 'Every currency in use, the places that use it, and the latest central bank reference rate (ECB or NBP) against the US dollar and euro, with source, license and date', responses: ok('Currencies', { type: 'object' }) } },
      '/v1/currencies/{code}.json': { get: { operationId: 'getCurrency', summary: 'One currency (lower-case ISO 4217 code, e.g. jpy) with a year of daily or weekly rates against the US dollar and yearly average official rates', parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string', example: 'jpy' } }], responses: ok('Currency', { type: 'object' }) } },
      '/v1/currencies/history.json': { get: { operationId: 'currencyHistory', summary: 'Five years of units per US dollar for every currency with a central bank rate, as column tables', responses: ok('Currency history', { type: 'object' }) } },
      '/v1/crypto.json': { get: { operationId: 'listCryptoGuides', summary: 'Plain-language guides to major cryptocurrencies (CC BY 4.0). No prices: market data is shown on web pages only', responses: ok('Crypto guides', { type: 'object' }) } },
      '/v1/sanctions.json': { get: { operationId: 'sanctionsByCountry', summary: 'US (OFAC), UK and UN Security Council sanctions programs named for each country, with official links, and counts of SDN and UK Sanctions List entries with an address there (no names)', responses: ok('Sanctions by country', { type: 'object' }) } },
      '/v1/airports.json': { get: { operationId: 'airportsByCountry', summary: 'Open airports by type and airports with scheduled passenger flights for every country and territory, with each place\'s main airports (OurAirports, public domain)', responses: ok('Airports by country', { type: 'object' }) } },
      '/v1/airports/{id}.json': { get: { operationId: 'getAirports', summary: 'One country\'s large and medium airports and any airport with scheduled passenger flights: name, type, IATA and ICAO codes, city, coordinates, elevation', parameters: [idParam], responses: ok('Airports in a place', { type: 'object' }) } },
      '/v1/compare.json': { get: { operationId: 'listComparisons', summary: 'Curated country vs country comparisons (e.g. japan-vs-south-korea) with links to each page, its Markdown and its JSON', responses: ok('Comparisons', { type: 'object' }) } },
      '/v1/compare/{pair}.json': { get: { operationId: 'getComparison', summary: 'Two places\'s latest figure for every compared field, each with source, license, period and cite string, flagged where the two describe different years or sources. Only curated pairs listed in /v1/compare.json', parameters: [{ name: 'pair', in: 'path', required: true, schema: { type: 'string', example: 'japan-vs-south-korea' } }], responses: ok('Comparison', { type: 'object' }) } },
      '/v1/licenses.json': { get: { operationId: 'listLicenses', summary: 'Licenses and whether commercial reuse is allowed', responses: ok('Licenses', { type: 'object' }) } },
    },
    components: { schemas: { Fact: fact } },
  };
  for (const item of Object.values(spec.paths)) item.get.tags = [TAG_OF[item.get.operationId]];
  return new Response(JSON.stringify(spec, null, 2));
}
