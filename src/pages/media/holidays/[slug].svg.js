// Holiday calendar images: /media/holidays/{id}-public-holidays-{year}.svg (src/lib/page-images.js).
import { holidayYears } from '../../../lib/holidays.js';
import { holidayCalendarSvg } from '../../../lib/page-images.js';

export function getStaticPaths() {
  return [...holidayYears()].flatMap(([id, years]) => [...years.keys()].filter((y) => years.get(y).rows.length)
    .map((year) => ({ params: { slug: `${id}-public-holidays-${year}` }, props: { id, year } })));
}
export const GET = ({ props }) => new Response(holidayCalendarSvg(props.id, props.year), { headers: { 'Content-Type': 'image/svg+xml' } });
