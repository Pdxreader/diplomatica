// One crop or meat by country (USDA FAS PSD, CC BY 4.0): every place's production,
// domestic use, imports and exports in tonnes, ranked, with shares of the world total.
import { COMMODITIES, cropSlug } from '../../../lib/food.js';
import { cropJson } from '../../../lib/food-api.js';
export function getStaticPaths() {
  return COMMODITIES.map((c) => ({ params: { crop: cropSlug(c.id) }, props: { cid: c.id } }));
}
export const GET = ({ props }) => new Response(JSON.stringify(cropJson(props.cid)));
