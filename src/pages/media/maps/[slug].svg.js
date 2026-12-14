// World maps drawn from data/world-map.json: one per continent (/media/maps/countries-in-{continent}.svg)
// and the capital cities map (/media/maps/world-capital-cities.svg). Locator maps in the same
// folder are static files in public/media/maps/.
import { continentIds, continentMapSvg, capitalsMapSvg } from '../../../lib/page-images.js';

export function getStaticPaths() {
  return [
    ...continentIds().map((c) => ({ params: { slug: `countries-in-${c}` }, props: { c } })),
    { params: { slug: 'world-capital-cities' }, props: {} },
  ];
}
export const GET = ({ props }) => new Response(props.c ? continentMapSvg(props.c) : capitalsMapSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
