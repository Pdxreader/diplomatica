// Cloudflare Pages Function: travel advisory history and changes (src/api/advisories.js),
// filtering the static /v1/advisories/ files from the same deployment.
import { createAdvisories } from '../../../../src/api/advisories.js';

export function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createAdvisories(loadJson, env)(request);
}
