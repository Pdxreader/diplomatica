// World maps for the crops and food trade pages (src/lib/food-images.js):
// /media/food/{crop}-production-by-country-map.svg and the /food/ hub map.
import { COMMODITIES } from '../../../lib/food.js';
import { cropImagePath, cropMapSvg, HUB_IMAGE_PATH, hubMapSvg } from '../../../lib/food-images.js';

const slugOf = (p) => p.split('/').pop().replace(/\.svg$/, '');
export function getStaticPaths() {
  return [
    { params: { slug: slugOf(HUB_IMAGE_PATH) }, props: { cid: null } },
    ...COMMODITIES.map((c) => ({ params: { slug: slugOf(cropImagePath(c.id)) }, props: { cid: c.id } })),
  ];
}
export const GET = ({ props }) => new Response(props.cid ? cropMapSvg(props.cid) : hubMapSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
