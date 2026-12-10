// Mystery-country maps for the World Quiz: each country's locator map with the
// country and capital names taken out, served under a code so the URL does not give
// the answer away. Neighbor labels and the world inset stay as clues.
import { getEntities, getMedia } from '../../../../lib/data.js';
import { mapCode, mysteryMapSvg } from '../../../../lib/quiz.js';

export function getStaticPaths() {
  return getEntities()
    .filter((e) => e.kind === 'sovereign' && getMedia(e.id).locator_map)
    .map((e) => ({ params: { code: mapCode(e.id) }, props: { id: e.id } }));
}

export function GET({ props }) {
  return new Response(mysteryMapSvg(props.id), { headers: { 'Content-Type': 'image/svg+xml' } });
}
