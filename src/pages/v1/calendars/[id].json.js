// One place's business-day calendar: holidays, observed and swapped days off, make-up
// working days (China's 调休), the weekend, and a status per day and per year
// (predicted from rules, or confirmed by an official notice). /v1/workdays/ does the date math.
import { getCalendars, calendarApi } from '../../../lib/calendars.js';

export function getStaticPaths() {
  return [...getCalendars().keys()].map((id) => ({ params: { id } }));
}
export function GET({ params }) {
  return new Response(JSON.stringify(calendarApi(params.id)), { headers: { 'Content-Type': 'application/json' } });
}
