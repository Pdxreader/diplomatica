// Country codes as CSV (see /country-codes/): ISO 3166-1, UN M49 and CIA GEC.
import { codesCsv } from '../lib/guides-data.js';
export function GET() {
  return new Response(codesCsv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
}
