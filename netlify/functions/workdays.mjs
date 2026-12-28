// Netlify Function: the same business-day API as functions/v1/workdays/, for the standby
// copy of the site on Netlify (see docs/disaster-recovery.md). Cloudflare Pages ignores this folder.
import { createWorkdays } from '../../src/api/workdays.js';

export default async (request) => {
  const loadJson = async (path) => {
    const res = await fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createWorkdays(loadJson)(request);
};

export const config = { path: ['/v1/workdays', '/v1/workdays/*'] };
