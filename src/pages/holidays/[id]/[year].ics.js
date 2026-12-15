// Calendar file of one country's public holidays for one year, for Google Calendar, Outlook and Apple Calendar.
import { getEntity, SITE } from '../../../lib/data.js';
import { holidayYears, holidaysFor, icsFor, makeupDays } from '../../../lib/holidays.js';

export function getStaticPaths() {
  return [...holidayYears()].flatMap(([id, years]) => [...years.keys()].filter((y) => years.get(y).rows.length).map((year) => ({ params: { id, year } })));
}
export function GET({ params }) {
  const e = getEntity(params.id);
  return new Response(icsFor(e, params.year, holidaysFor(params.id, params.year).rows, SITE, makeupDays(params.id, params.year)), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
