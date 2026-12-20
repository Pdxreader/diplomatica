// The third picture on /bulk-data-license/: how the pack's tables join, with real row counts.
import { bulkDiagramSvg } from '../../../lib/bulk-license.js';

export const GET = () => new Response(bulkDiagramSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
