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
  ['Travel', 'Airports by country and travel advisories from eight governments'],
  ['Food and agriculture', 'Crop and meat production, use, imports and exports by country (USDA FAS PSD)'],
  ['Business days', 'Business-day calendars and working-day math, with make-up workdays and official notices'],
  ['Reference', 'Sources and licenses, and dead CIA World Factbook links resolved to working pages'],
];
const TAG_OF = {
  listEntities: 'Countries', getEntity: 'Countries', listFields: 'Fields', getField: 'Fields', rankCountries: 'Fields',
  getFreshness: 'Changes', listChanges: 'Changes', worldMonitor: 'Changes', listSources: 'Reference', ciaLink: 'Reference', ciaLinkTables: 'Reference', factbookAudit: 'Reference', listLicenses: 'Reference',
  riskSnapshot: 'Security', sanctionsByCountry: 'Security', listCurrencies: 'Finance', getCurrency: 'Finance', currencyHistory: 'Finance',
  listCryptoGuides: 'Finance', worldClock: 'Travel', airportsByCountry: 'Travel', getAirports: 'Travel', foodByCrop: 'Food and agriculture', getFoodCrop: 'Food and agriculture', foodByCountry: 'Food and agriculture', calendarStatus: 'Business days', getCalendar: 'Business days', getRegionalCalendars: 'Business days', workdays: 'Business days', workdaysBatch: 'Business days', travelAdvisories: 'Travel', getAdvisories: 'Travel', advisoryChanges: 'Travel', advisoryHistory: 'Travel', advisoryAlerts: 'Travel', advisoryAlertFeed: 'Travel', listComparisons: 'Comparisons', getComparison: 'Comparisons',
};

export function GET() {
  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'Diplomatica Factbook API',
      version: '1.0.0',
      description: `Free, read-only JSON about ${getEntities().length} countries, territories and oceans across ${publicFields().length} fields, the open successor to the CIA World Factbook. No key. Every fact carries source, license, period and a citation. Files are static and cached for an hour, except the business-day math (/v1/workdays/) and advisory history endpoints, which compute answers from those files.`,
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
      '/v1/time.json': { get: { operationId: 'worldClock', summary: 'Every country and territory with its IANA time zones, standard and summer UTC offsets, next daylight saving changes, weekend days and public holidays (IANA tz database, public domain; python-holidays, MIT), plus the world clock city pages', responses: ok('World clock data', { type: 'object' }) } },
      '/v1/airports.json': { get: { operationId: 'airportsByCountry', summary: 'Open airports by type and airports with scheduled passenger flights for every country and territory, with each place\'s main airports (OurAirports, public domain)', responses: ok('Airports by country', { type: 'object' }) } },
      '/v1/food.json': { get: { operationId: 'foodByCrop', summary: 'World production and the biggest producer, user, importer and exporter of 14 major crops and meats (USDA FAS PSD, CC BY 4.0)', responses: ok('Crops and food trade', { type: 'object' }) } },
      '/v1/food/{crop}.json': { get: { operationId: 'getFoodCrop', summary: 'One crop or meat: every place\'s production, domestic use, imports and exports in tonnes, ranked, with shares of the world total', parameters: [{ name: 'crop', in: 'path', required: true, schema: { type: 'string', enum: ['wheat', 'corn', 'rice', 'barley', 'sorghum', 'soybeans', 'rapeseed', 'palm-oil', 'sugar', 'coffee', 'cotton', 'beef', 'pork', 'chicken'] } }], responses: ok('One crop by country', { type: 'object' }) } },
      '/v1/food/countries.json': { get: { operationId: 'foodByCountry', summary: 'For every place USDA reports: each crop and meat it produces, uses, imports and exports, with world rank', responses: ok('Crops and food trade for every place', { type: 'object' }) } },
      '/v1/airports/{id}.json': { get: { operationId: 'getAirports', summary: 'One country\'s large and medium airports and any airport with scheduled passenger flights: name, type, IATA and ICAO codes, city, coordinates, elevation', parameters: [idParam], responses: ok('Airports in a place', { type: 'object' }) } },
      '/v1/compare.json': { get: { operationId: 'listComparisons', summary: 'Curated country vs country comparisons (e.g. japan-vs-south-korea) with links to each page, its Markdown and its JSON', responses: ok('Comparisons', { type: 'object' }) } },
      '/v1/compare/{pair}.json': { get: { operationId: 'getComparison', summary: 'Two places\'s latest figure for every compared field, each with source, license, period and cite string, flagged where the two describe different years or sources, plus gdp_by_year (GDP measures for the same year from the same publisher). Only curated pairs listed in /v1/compare.json', parameters: [{ name: 'pair', in: 'path', required: true, schema: { type: 'string', example: 'japan-vs-south-korea' } }], responses: ok('Comparison', { type: 'object' }) } },
      '/v1/calendars/status.json': { get: { operationId: 'calendarStatus', summary: 'Every business-day calendar with each year\'s status (predicted from holiday rules, or announced/gazetted by an official notice) and working-day count', responses: ok('Calendar status', { type: 'object' }) } },
      '/v1/calendars/{id}.json': { get: { operationId: 'getCalendar', summary: 'One country\'s business-day calendar for four years: holidays, observed and swapped days off, make-up working days (China\'s 调休), the weekend, per-day status and sources', parameters: [idParam], responses: ok('Business-day calendar', { type: 'object' }) } },
      '/v1/calendars/{id}/subdivisions.json': { get: { operationId: 'getRegionalCalendars', summary: 'One country\'s regional business-day calendars (states, provinces, cantons...): each region as differences from the national calendar (add, remove, weekend), with working days per year. Only for countries listed with subdivisions > 0 in status.json', parameters: [idParam], responses: ok('Regional calendars', { type: 'object' }) } },
      '/v1/workdays/{id}/{op}': { get: { operationId: 'workdays', summary: 'Business-day math (dynamic): id is a country, or a state or province as an ISO 3166-2 code (US-CA); op is check (date), next or previous (date, inclusive), add (date, days), between (start, end) or calendar (year: the merged list of days). Optional region (code, ISO 3166-2 code or name), weekend override and require=confirmed|gazetted (422 calendar_not_confirmed if a year is still predicted). Every answer carries the status and sources of the years it used', parameters: [idParam, { name: 'op', in: 'path', required: true, schema: { type: 'string', enum: ['check', 'next', 'previous', 'add', 'between', 'calendar'] } }, { name: 'region', in: 'query', schema: { type: 'string', example: 'CA' } }, { name: 'year', in: 'query', schema: { type: 'integer', example: 2027 } }, { name: 'date', in: 'query', schema: { type: 'string', format: 'date', example: '2027-01-31' } }, { name: 'days', in: 'query', schema: { type: 'integer', example: 3 } }, { name: 'start', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'end', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'weekend', in: 'query', schema: { type: 'string', example: 'fri,sat' } }, { name: 'require', in: 'query', schema: { type: 'string', enum: ['confirmed', 'gazetted'] } }, { name: 'inclusive', in: 'query', schema: { type: 'boolean' } }], responses: ok('Business-day answer', { type: 'object' }) } },
      '/v1/workdays/batch': { post: { operationId: 'workdaysBatch', summary: 'Up to 1,000 business-day calls in one request: {"requests":[{"country":"china","op":"check","date":"2027-01-31"}]}', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { requests: { type: 'array', maxItems: 1000, items: { type: 'object' } } } } } } }, responses: ok('Batch results', { type: 'object' }) } },
      '/v1/advisories.json': { get: { operationId: 'travelAdvisories', summary: 'Latest travel advisory for every place from the US, UK, Canadian, Japanese, Dutch, New Zealand, French and Taiwanese governments, each with its own wording and on one shared 1-4 scale, plus the median level', responses: ok('Travel advisories', { type: 'object' }) } },
      '/v1/advisories/{id}.json': { get: { operationId: 'getAdvisories', summary: 'One place\'s travel advisories: latest per government, median level, full history since 8 December 2026 and level changes', parameters: [idParam], responses: ok('Travel advisories for a place', { type: 'object' }) } },
      '/v1/advisories/changes.json': { get: { operationId: 'advisoryChanges', summary: 'Every travel advisory level change since history began, newest first. Filter dynamically with GET /v1/advisories/changes?since=&issuer=&country=&min_level=', responses: ok('Advisory changes', { type: 'object' }) } },
      '/v1/advisories/history/{id}': { get: { operationId: 'advisoryHistory', summary: 'Travel advisory history for one place (dynamic), filtered by issuer (us, uk, ca, jp, nl), since and until', parameters: [idParam, { name: 'issuer', in: 'query', schema: { type: 'string' } }, { name: 'since', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'until', in: 'query', schema: { type: 'string', format: 'date' } }], responses: ok('Advisory history', { type: 'object' }) } },
      '/v1/cia-link': { get: { operationId: 'ciaLink', summary: 'Dead CIA World Factbook link to working page (dynamic): pass any old cia.gov or odci.gov Factbook URL (1990s to 2026, or an Internet Archive copy) as url, up to 50 times. Returns the matching Diplomatica page for the same country, field or ranking, match (exact, close or none), the edition the link pointed to, an Internet Archive link and a citation. lang=es|zh|ja|ko|ar|fr|pt|de returns the translated page where there is one', parameters: [{ name: 'url', in: 'query', required: true, schema: { type: 'string', example: 'https://www.cia.gov/library/publications/the-world-factbook/geos/fr.html' } }, { name: 'lang', in: 'query', schema: { type: 'string' } }], responses: ok('Resolved link', { type: 'object' }) } },
      '/v1/factbook-audit.json': { get: { operationId: 'factbookAudit', summary: 'Audit of the final CIA World Factbook: lines already wrong or out of date when it closed on 4 February 2026, each with the Factbook text, the correct value and the official source; plus next election dates that had passed, party seats above the chamber size and the years of public debt figures. Also as CSV at /cia-world-factbook-errors.csv', responses: ok('Factbook audit', { type: 'object' }) } },
      '/v1/cia-factbook-links.json': { get: { operationId: 'ciaLinkTables', summary: 'The lookup tables behind /v1/cia-link: GEC codes, CIA country slugs, old field numbers and field slugs mapped to Diplomatica ids and field keys', responses: ok('Lookup tables', { type: 'object' }) } },
      '/v1/advisories/alerts.json': { get: { operationId: 'advisoryAlerts', summary: 'Every travel advisory alert since history began, newest first: a level raised or lowered (own or shared scale), parts of a country given a different level, or advice reissued with a new date. Includes place names in nine languages', responses: ok('Advisory alerts', { type: 'object' }) } },
      '/v1/advisories/alerts/{id}.{format}': { get: { operationId: 'advisoryAlertFeed', summary: 'Alert feed for one place, or all with id "all" (dynamic): format xml (RSS 2.0) or json (JSON Feed 1.1). levels=1 for level changes only, issuer=us,uk, lang=en|es|zh|ja|ko|ar|fr|pt|de', parameters: [{ ...idParam, description: 'Entity id from /v1/advisories.json, or "all".' }, { name: 'format', in: 'path', required: true, schema: { type: 'string', enum: ['xml', 'json'] } }, { name: 'levels', in: 'query', schema: { type: 'string', enum: ['1'] } }, { name: 'issuer', in: 'query', schema: { type: 'string' } }, { name: 'lang', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'RSS 2.0 or JSON Feed 1.1', content: { 'application/rss+xml': { schema: { type: 'string' } }, 'application/feed+json': { schema: { type: 'object' } } } }, 404: { description: 'Unknown id' } } } },
      '/v1/licenses.json': { get: { operationId: 'listLicenses', summary: 'Licenses and whether commercial reuse is allowed', responses: ok('Licenses', { type: 'object' }) } },
    },
    components: { schemas: { Fact: fact } },
  };
  for (const item of Object.values(spec.paths)) for (const op of Object.values(item)) op.tags = [TAG_OF[op.operationId]];
  return new Response(JSON.stringify(spec, null, 2));
}
