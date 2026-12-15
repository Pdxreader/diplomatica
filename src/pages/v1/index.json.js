import { SITE, getEntities, publicFields } from '../../lib/data.js';

export function GET() {
  return new Response(JSON.stringify({
    name: 'Diplomatica Factbook API',
    version: 'v1',
    docs: `${SITE}/data/`,
    openapi: `${SITE}/v1/openapi.json`,
    mcp: `${SITE}/mcp`,
    entities: getEntities().length,
    fields: publicFields().length,
    endpoints: {
      entities: `${SITE}/v1/entities.json`,
      entity: `${SITE}/v1/entities/{id}.json`,
      fields: `${SITE}/v1/fields.json`,
      field: `${SITE}/v1/fields/{key}.json`,
      ranking: `${SITE}/v1/fields/{key}/ranking.json`,
      sources: `${SITE}/v1/sources.json`,
      licenses: `${SITE}/v1/licenses.json`,
      freshness: `${SITE}/v1/freshness.json`,
      changes: `${SITE}/v1/changes.json`,
      monitor: `${SITE}/v1/monitor.json`,
      risk: `${SITE}/v1/risk.json`,
      sanctions: `${SITE}/v1/sanctions.json`,
      currencies: `${SITE}/v1/currencies.json`,
      currency: `${SITE}/v1/currencies/{code}.json`,
      currency_history: `${SITE}/v1/currencies/history.json`,
      crypto_guides: `${SITE}/v1/crypto.json`,
      airports: `${SITE}/v1/airports.json`,
      airports_in_place: `${SITE}/v1/airports/{id}.json`,
      comparisons: `${SITE}/v1/compare.json`,
      comparison: `${SITE}/v1/compare/{a}-vs-{b}.json`,
    },
  }));
}
