// Cloudflare Pages Function: dead CIA World Factbook links resolved to Diplomatica pages,
// as 301 redirects from the 1990s-2000s paths (/cia/publications/factbook/..., used on www.odci.gov
// and www.cia.gov), see src/api/cia-link.js.
import { counted } from '../../../src/lib/usage.js';
import { createCiaLinks } from '../../../src/api/cia-link.js';

// Counted anonymously (src/lib/usage.js): no IPs, no query strings, no added latency.
export const onRequest = counted('cia-redirect', ({ request, env }) => {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createCiaLinks(loadJson)(request);
});
