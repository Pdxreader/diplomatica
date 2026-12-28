// Latest travel advisory per place from eight governments, on one 1-4 scale, with the consensus level.
import { advisoryPlaces, advisoryApiPlace, activeIssuers, issuerSource, advisoriesAsOf, historySince, SCALE_NOTE } from '../../lib/advisories.js';
import { SITE } from '../../lib/data.js';

export function GET() {
  return new Response(JSON.stringify({
    url: `${SITE}/v1/advisories.json`, page: `${SITE}/travel-advisories/`, retrieved_at: advisoriesAsOf(), history_since: historySince(),
    issuers: activeIssuers().map(issuerSource), scale: SCALE_NOTE,
    place_url: `${SITE}/v1/advisories/{id}.json`, changes: `${SITE}/v1/advisories/changes.json`, history_api: `${SITE}/v1/advisories/history/{id}?issuer=ca&since=2026-12-08`,
    cite: `Travel advisories compared across governments. Diplomatica Factbook, ${SITE}/travel-advisories/ (retrieved ${advisoriesAsOf()}).`,
    data: advisoryPlaces().map((p) => advisoryApiPlace(p, { history: false })),
  }), { headers: { 'Content-Type': 'application/json' } });
}
