// Netlify Function: the same advisory history API as functions/v1/advisories/, for the
// standby copy of the site on Netlify. Cloudflare Pages ignores this folder.
import { createAdvisories } from '../../src/api/advisories.js';
import { assetLoader } from '../../src/api/assets-netlify.js';

export default async (request) => {
  const loadJson = assetLoader(request);
  return createAdvisories(loadJson, process.env)(request);
};

export const config = { path: ['/v1/advisories/history/*', '/v1/advisories/changes'] };
