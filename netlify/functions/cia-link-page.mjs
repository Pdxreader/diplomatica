// Netlify Function: the page checker (functions/v1/cia-link/page.js) is switched off on the
// standby copy of the site. Cloudflare's servers can't reach private networks; this host
// makes no such promise, so it doesn't open addresses visitors type. The link fixer page
// tells people to paste the links instead.
import { createCiaPageCheck } from '../../src/api/cia-page-check.js';

export default createCiaPageCheck(null);
export const config = { path: '/v1/cia-link/page' };
