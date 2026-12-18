// Lookup tables for turning old CIA World Factbook links into Diplomatica pages
// (see /fix-cia-world-factbook-links/ and src/lib/cia-links.js).
import { ciaLinkMap } from '../../lib/cia-link-map.js';
export const GET = () => new Response(JSON.stringify(ciaLinkMap()));
