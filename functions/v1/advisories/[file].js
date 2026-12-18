// Cloudflare Pages Function: the plan gate (src/api/gate.js) for /v1/advisories/{id}.json
// and /v1/advisories/changes.json. No key: latest US and UK advice. Paid key: all five
// governments, the consensus and the history.
import { createGate } from '../../../src/api/gate.js';
import { assetLoader } from '../../../src/api/assets-cf.js';

export const onRequest = ({ request, env }) => createGate(assetLoader(request, env), env)(request);
