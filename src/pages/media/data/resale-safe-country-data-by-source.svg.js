// The picture on /bulk-data-license/: rows in the resale-safe pack by source (src/lib/bulk-license.js).
import { bulkSvg } from '../../../lib/bulk-license.js';

export const GET = () => new Response(bulkSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
