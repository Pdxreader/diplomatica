// Cloudflare Pages Function: dead CIA World Factbook links resolved to Diplomatica pages,
// as 301 redirects from the old cia.gov paths (/the-world-factbook/...), so swapping
// "www.cia.gov" for "diplomatica.io" in an old link works (see src/api/cia-link.js).
import { counted } from '../../src/lib/usage.js';
import { createCiaLinks } from '../../src/api/cia-link.js';

// Counted anonymously (src/lib/usage.js): no IPs, no query strings, no added latency.
export const onRequest = counted('cia-redirect', ({ request, env }) => {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createCiaLinks(loadJson)(request);
});
