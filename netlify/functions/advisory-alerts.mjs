// Netlify Function: the same travel advisory alert feeds as functions/v1/advisories/alerts/,
// for the standby copy of the site on Netlify. Cloudflare Pages ignores this folder.
import { createAlertFeeds } from '../../src/api/advisory-alerts.js';

export default async (request) => {
  const loadJson = async (path) => {
    const res = await fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createAlertFeeds(loadJson)(request);
};

export const config = { path: ['/v1/advisories/alerts/*'] };
