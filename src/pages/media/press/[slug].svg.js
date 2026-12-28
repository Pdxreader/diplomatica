// The drawn image of each monthly update on /press/: key figures and the busiest
// crawlers (src/lib/press.js). Diplomatica's own work, CC BY 4.0.
import { PRESS_UPDATES, pressImagePath, pressSvg } from '../../../lib/press.js';

export function getStaticPaths() {
  return PRESS_UPDATES.map((u) => ({ params: { slug: pressImagePath(u).split('/').pop().replace(/\.svg$/, '') }, props: { u } }));
}
export const GET = ({ props }) => new Response(pressSvg(props.u), { headers: { 'Content-Type': 'image/svg+xml' } });
