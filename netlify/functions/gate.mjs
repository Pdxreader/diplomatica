// Netlify Function: the same plan gate as functions/v1/calendars/[file].js and
// functions/v1/advisories/[file].js (src/api/gate.js), for the standby copy of the site.
import { createGate } from '../../src/api/gate.js';
import { assetLoader } from '../../src/api/assets-netlify.js';

export default async (request) => createGate(assetLoader(request), process.env)(request);

export const config = { path: ['/v1/calendars/*', '/v1/advisories.json', '/v1/advisories/:file.json'] };
