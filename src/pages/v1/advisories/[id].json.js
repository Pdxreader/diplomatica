// One place's travel advisories: latest per government, consensus level, and the full history since 8 December 2026.
import { advisoryPlaces, advisoryPlace, advisoryApiPlace, activeIssuers, issuerSource, SCALE_NOTE } from '../../../lib/advisories.js';
import { SITE } from '../../../lib/data.js';

export function getStaticPaths() {
  return advisoryPlaces().map((p) => ({ params: { id: p.entity.id } }));
}
export function GET({ params }) {
  const p = advisoryPlace(params.id);
  return new Response(JSON.stringify({
    url: `${SITE}/v1/advisories/${p.entity.id}.json`, scale: SCALE_NOTE, issuers: activeIssuers().map(issuerSource),
    cite: `${p.entity.name}: travel advisories from ${activeIssuers().map((i) => i.country).join(', ')}. Diplomatica Factbook, ${SITE}/v1/advisories/${p.entity.id}.json.`,
    ...advisoryApiPlace(p),
  }), { headers: { 'Content-Type': 'application/json' } });
}
