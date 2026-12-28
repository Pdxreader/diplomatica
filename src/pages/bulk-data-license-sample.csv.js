// Free sample of the planned bulk data pack: every resale-safe fact for four countries,
// with license and source columns (src/lib/bulk-license.js).
import { bulkSampleCsv } from '../lib/bulk-license.js';

export const GET = () => new Response(bulkSampleCsv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
