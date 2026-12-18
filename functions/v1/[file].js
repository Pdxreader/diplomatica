// Cloudflare Pages Function: the plan gate (src/api/gate.js) for /v1/advisories.json.
// public/_routes.json sends only that path here; anything else falls through to the
// static file.
import { createGate, isGated } from '../../src/api/gate.js';
import { assetLoader } from '../../src/api/assets-cf.js';

export const onRequest = ({ request, env }) => {
  if (!isGated(new URL(request.url).pathname)) return env.ASSETS.fetch(request);
  return createGate(assetLoader(request, env), env)(request);
};
