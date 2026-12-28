// Cloudflare Pages Function: /{lang}/compare/{a}-vs-{b}/, same as functions/compare/[pair].js.
import { counted } from '../../../src/lib/usage.js';
import { compareRedirect } from '../../../src/api/compare-redirect.js';

// Counted anonymously (src/lib/usage.js): no IPs, no query strings, no added latency.
export const onRequest = counted('compare-pair', ({ request, env }) => compareRedirect(request, (path) => env.ASSETS.fetch(new URL(path, request.url))));
