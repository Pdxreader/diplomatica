// Airport maps: /media/airports/airports-in-{id}.svg, one per place with airports on its locator map.
import { airportPlaces } from '../../../lib/airports.js';
import { airportImage, airportMapSvg } from '../../../lib/page-images.js';

export function getStaticPaths() {
  return airportPlaces().filter((p) => airportImage(p.entity.id)).map((p) => ({ params: { slug: `airports-in-${p.entity.id}` }, props: { id: p.entity.id } }));
}
export const GET = ({ props }) => new Response(airportMapSvg(props.id), { headers: { 'Content-Type': 'image/svg+xml' } });
