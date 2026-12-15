// Lesson maps: /media/teach/{slug}-countries-map.svg, the countries each lesson's worksheet table covers.
import { LESSONS, getLesson } from '../../../lib/lessons.js';
import { lessonImage, lessonMapSvg } from '../../../lib/page-images.js';

export function getStaticPaths() {
  return LESSONS.filter((l) => lessonImage(l)).map((l) => ({ params: { slug: `${l.slug}-countries-map` }, props: { slug: l.slug } }));
}
export const GET = ({ props }) => {
  const l = getLesson(props.slug);
  return new Response(lessonMapSvg(lessonImage(l).ids, `${l.title}: countries in the lesson`, `Map: Diplomatica, from Natural Earth (public domain). CC BY 4.0. diplomatica.io/teach/${l.slug}/`), { headers: { 'Content-Type': 'image/svg+xml' } });
};
