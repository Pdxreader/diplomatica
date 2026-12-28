// One country's regional business-day calendars (states, provinces, cantons...), each stored
// as differences from the national calendar, with working-day counts per region and year.
// /v1/workdays/{ISO 3166-2 code}/ merges them for date math (src/lib/subdivisions.js).
import { getSubdivisionFiles, subdivisionsApi } from '../../../../lib/calendars.js';

export function getStaticPaths() {
  return [...getSubdivisionFiles().keys()].map((id) => ({ params: { id } }));
}
export function GET({ params }) {
  return new Response(JSON.stringify(subdivisionsApi(params.id)), { headers: { 'Content-Type': 'application/json' } });
}
