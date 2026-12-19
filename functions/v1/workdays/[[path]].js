// Cloudflare Pages Function: business-day math at https://diplomatica.io/v1/workdays/
// It reads the static calendars (/v1/calendars/{id}.json) from the same deployment.
import { counted } from '../../../src/lib/usage.js';
import { createWorkdays } from '../../../src/api/workdays.js';

// Counted anonymously (src/lib/usage.js): no IPs, no query strings, no added latency.
export const onRequest = counted('workdays', ({ request, env }) => {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createWorkdays(loadJson)(request);
});
