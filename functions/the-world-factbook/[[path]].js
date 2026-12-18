// Cloudflare Pages Function: dead CIA World Factbook links resolved to Diplomatica pages,
// as 301 redirects from the old cia.gov paths (/the-world-factbook/...), so swapping
// "www.cia.gov" for "diplomatica.io" in an old link works (see src/api/cia-link.js).
import { createCiaLinks } from '../../src/api/cia-link.js';

export function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createCiaLinks(loadJson)(request);
}
