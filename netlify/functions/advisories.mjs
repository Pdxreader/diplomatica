// Netlify Function: the same advisory history API as functions/v1/advisories/, for the
// standby copy of the site on Netlify. Cloudflare Pages ignores this folder.
import { createAdvisories } from '../../src/api/advisories.js';

export default async (request) => {
  const loadJson = async (path) => {
    const res = await fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createAdvisories(loadJson)(request);
};

export const config = { path: ['/v1/advisories/history/*', '/v1/advisories/changes'] };
