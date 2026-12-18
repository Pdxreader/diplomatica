// Cloudflare Pages Function: dead CIA World Factbook links resolved to Diplomatica pages,
// as 301 redirects from the 1990s-2000s paths (/cia/publications/factbook/..., used on www.odci.gov
// and www.cia.gov), see src/api/cia-link.js.
import { createCiaLinks } from '../../../src/api/cia-link.js';

export function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createCiaLinks(loadJson)(request);
}
