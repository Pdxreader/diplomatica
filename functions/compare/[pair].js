// Cloudflare Pages Function: /compare/{a}-vs-{b}/ for pairs without a page answer 301 instead of
// 404 (see src/api/compare-redirect.js). Curated pair pages are served unchanged.
import { counted } from '../../src/lib/usage.js';
import { compareRedirect } from '../../src/api/compare-redirect.js';

// Counted anonymously (src/lib/usage.js): no IPs, no query strings, no added latency.
export const onRequest = counted('compare-pair', ({ request, env }) => compareRedirect(request, (path) => env.ASSETS.fetch(new URL(path, request.url))));
