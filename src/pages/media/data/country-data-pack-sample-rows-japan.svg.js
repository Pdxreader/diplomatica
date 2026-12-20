// The second picture on /bulk-data-license/: real pack rows for Japan (src/lib/bulk-license.js).
import { bulkRowsSvg } from '../../../lib/bulk-license.js';

export const GET = () => new Response(bulkRowsSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
