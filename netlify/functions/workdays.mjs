// Netlify Function: the same business-day API as functions/v1/workdays/, for the standby
// copy of the site on Netlify (see docs/disaster-recovery.md). Cloudflare Pages ignores this folder.
import { createWorkdays } from '../../src/api/workdays.js';
import { assetLoader } from '../../src/api/assets-netlify.js';

export default async (request) => {
  const loadJson = assetLoader(request);
  return createWorkdays(loadJson, process.env)(request);
};

export const config = { path: ['/v1/workdays', '/v1/workdays/*'] };
