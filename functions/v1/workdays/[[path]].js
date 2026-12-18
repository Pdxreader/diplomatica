// Cloudflare Pages Function: business-day math at https://diplomatica.io/v1/workdays/
// It reads the static calendars (/v1/calendars/{id}.json) from the same deployment.
import { createWorkdays } from '../../../src/api/workdays.js';

export function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createWorkdays(loadJson, env)(request);
}
