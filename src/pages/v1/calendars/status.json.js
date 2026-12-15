// How firm each place's business-day calendar is, year by year: predicted (from holiday
// rules) or confirmed by an official notice (announced, gazetted), with working-day counts.
import { calendarStatus, NEXT_NOTICE, getCalendars } from '../../../lib/calendars.js';
import { SITE } from '../../../lib/data.js';

export function GET() {
  const any = getCalendars().values().next().value;
  return new Response(JSON.stringify({
    url: `${SITE}/v1/calendars/status.json`,
    years: any?.years.map((y) => y.year) ?? [],
    statuses: { predicted: 'Computed from holiday rules (python-holidays). Lunar and announced holidays can still move.', announced: 'An official notice for the year has been seen.', gazetted: 'Set by a published official act or notice.' },
    next_notices: NEXT_NOTICE,
    calendar_url: `${SITE}/v1/calendars/{id}.json`,
    data: calendarStatus(),
  }), { headers: { 'Content-Type': 'application/json' } });
}
