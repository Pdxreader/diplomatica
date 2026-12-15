// World maps of each indexed field: /media/fields/{label}-by-country-map.svg (src/lib/page-images.js).
import { fieldMapKeys, fieldImagePath, fieldMapSvg } from '../../../lib/page-images.js';

export function getStaticPaths() {
  return fieldMapKeys().map((key) => ({ params: { slug: fieldImagePath(key).split('/').pop().replace(/\.svg$/, '') }, props: { key } }));
}
export const GET = ({ props }) => new Response(fieldMapSvg(props.key), { headers: { 'Content-Type': 'image/svg+xml' } });
