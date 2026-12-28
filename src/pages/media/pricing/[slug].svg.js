// The API plans image for /pricing/ (src/lib/pricing-image.js).
import { pricingSvg } from '../../../lib/pricing-image.js';

export const getStaticPaths = () => [{ params: { slug: 'diplomatica-api-plans-free-builder-business' } }];
export const GET = () => new Response(pricingSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
