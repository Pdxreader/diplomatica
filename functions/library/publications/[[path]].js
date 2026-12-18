// Cloudflare Pages Function: dead CIA World Factbook links resolved to Diplomatica pages,
// as 301 redirects from the pre-2021 cia.gov paths (/library/publications/the-world-factbook/...
// and /library/publications/resources/the-world-factbook/...), see src/api/cia-link.js.
import { createCiaLinks } from '../../../src/api/cia-link.js';

export function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createCiaLinks(loadJson)(request);
}
