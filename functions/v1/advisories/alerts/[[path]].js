// Cloudflare Pages Function: travel advisory alert feeds per country (src/api/advisory-alerts.js),
// filtering the static /v1/advisories/alerts.json from the same deployment.
import { createAlertFeeds } from '../../../../src/api/advisory-alerts.js';

export function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createAlertFeeds(loadJson)(request);
}
