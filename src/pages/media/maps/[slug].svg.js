// World maps drawn from data/world-map.json: one per continent (/media/maps/countries-in-{continent}.svg)
// the capital cities, regions and ISO code maps. Locator maps in the same
// folder are static files in public/media/maps/.
import { continentIds, continentMapSvg, capitalsMapSvg, regionsMapSvg, codesMapSvg } from '../../../lib/page-images.js';

const OTHER = { 'world-capital-cities': capitalsMapSvg, 'world-countries-by-region': regionsMapSvg, 'world-map-iso-country-codes': codesMapSvg };

export function getStaticPaths() {
  return [
    ...continentIds().map((c) => ({ params: { slug: `countries-in-${c}` }, props: { c } })),
    ...Object.keys(OTHER).map((slug) => ({ params: { slug }, props: { slug } })),
  ];
}
export const GET = ({ props }) => new Response(props.c ? continentMapSvg(props.c) : OTHER[props.slug](), { headers: { 'Content-Type': 'image/svg+xml' } });
