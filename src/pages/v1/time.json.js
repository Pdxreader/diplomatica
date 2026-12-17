// World clock data: every country's IANA time zones, standard and summer UTC offsets,
// next daylight saving changes, weekend days and public holidays, plus the city pages.
import { timeApi } from '../../lib/world-time.js';
export const GET = () => new Response(JSON.stringify(timeApi()), { headers: { 'Content-Type': 'application/json' } });
