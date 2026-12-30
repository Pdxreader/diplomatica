// Cloudflare Pages Function: checks one web page for dead CIA World Factbook links, at
// https://diplomatica.io/v1/cia-link/page?url=... (see src/api/cia-page-check.js for the
// safety rules on opening addresses that visitors type).
import { counted } from '../../../src/lib/usage.js';
import { createCiaPageCheck, createPageChecker } from '../../../src/api/cia-page-check.js';

// Counted anonymously (src/lib/usage.js): no IPs, no query strings, no added latency.
export const onRequest = counted('cia-link-page', ({ request, env }) => {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createCiaPageCheck(createPageChecker({ loadJson }))(request);
});
