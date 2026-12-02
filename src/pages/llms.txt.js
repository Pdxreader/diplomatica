import { SITE, getEntities, publicFields, getFields } from '../lib/data.js';

export function GET() {
  const rankable = getFields().filter((f) => f.rankable).map((f) => `- ${f.label}: ${SITE}/rank/${f.key}/ (JSON: ${SITE}/v1/fields/${f.key}/ranking.json)`).join('\n');
  const body = `# Diplomatica Factbook

> Clear, cited facts about ${getEntities().length} countries, territories and oceans. The base layer is the final edition of the CIA World Factbook (public domain; the CIA discontinued it in February 2026). Every fact carries its source, license, period and a citation string.

Diplomatica is independent and not affiliated with the CIA.

## How to cite
Each fact has a permanent URL of the form ${SITE}/country/{id}/#{field_key}, for example ${SITE}/country/france/#people.population. The JSON for each fact includes a "cite" string. Please quote the period (the year a figure describes), since most values are estimates.

## API (no key needed)
- Index: ${SITE}/v1/index.json
- All entities with ids and ISO codes: ${SITE}/v1/entities.json
- One entity, all current facts grouped by category: ${SITE}/v1/entities/{id}.json (example: ${SITE}/v1/entities/japan.json)
- Field catalog (${publicFields().length} fields): ${SITE}/v1/fields.json
- One field for every entity: ${SITE}/v1/fields/{key}.json
- Ranking of sovereign states: ${SITE}/v1/fields/{key}/ranking.json
- Sources and licenses: ${SITE}/v1/sources.json, ${SITE}/v1/licenses.json

## Rankings
${rankable}

## Pages
- Countries: ${SITE}/countries/
- Fields: ${SITE}/fields/
- Compare two countries: ${SITE}/compare/{a}-vs-{b}/
- Sources: ${SITE}/sources/
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
