// Cloudflare Pages Function: the plan gate (src/api/gate.js) for /v1/calendars/{id}.json.
// No key: the current year. Builder or Business key: more years. status.json stays open.
import { createGate } from '../../../src/api/gate.js';
import { assetLoader } from '../../../src/api/assets-cf.js';

export const onRequest = ({ request, env }) => createGate(assetLoader(request, env), env)(request);
