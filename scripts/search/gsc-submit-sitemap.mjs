#!/usr/bin/env node
// Submits the sitemap index to Google Search Console, so Google re-reads it.
// Google retired the anonymous sitemap "ping" in 2023; the Search Console API
// (sitemaps.submit) is the supported way. It authenticates as a service account
// that has been added as an Owner of the Search Console property.
//
// Needs GSC_SERVICE_ACCOUNT_JSON: the service account's JSON key (a GitHub secret).
// Without it the script explains what is missing and exits 0, so the workflow
// never fails before the account is set up. Uses only Node built-ins.
//
//   GSC_SERVICE_ACCOUNT_JSON="$(cat key.json)" node scripts/search/gsc-submit-sitemap.mjs
import crypto from 'node:crypto';

const PROPERTY = process.env.GSC_PROPERTY || 'sc-domain:diplomatica.io';
const SITEMAPS = (process.env.GSC_SITEMAPS || 'https://diplomatica.io/sitemap.xml').split(',').map((s) => s.trim()).filter(Boolean);
const SCOPE = 'https://www.googleapis.com/auth/webmasters';
const API = 'https://www.googleapis.com/webmasters/v3';

const raw = process.env.GSC_SERVICE_ACCOUNT_JSON;
if (!raw) {
  console.log('GSC_SERVICE_ACCOUNT_JSON is not set: skipping the Search Console sitemap submission.');
  console.log('Add the service account key as a repository secret to turn this on (see docs/search-console.md).');
  process.exit(0);
}
const key = JSON.parse(raw);

// OAuth 2.0 for service accounts: a signed JWT exchanged for an access token.
const b64url = (s) => Buffer.from(s).toString('base64url');
async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: key.token_uri || 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${claims}`), key.private_key).toString('base64url');
  const r = await fetch(key.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${sig}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`token request failed (${r.status}): ${j.error_description || j.error}`);
  return j.access_token;
}

const token = await accessToken();
const auth = { Authorization: `Bearer ${token}` };
const site = encodeURIComponent(PROPERTY);
for (const sm of SITEMAPS) {
  const r = await fetch(`${API}/sites/${site}/sitemaps/${encodeURIComponent(sm)}`, { method: 'PUT', headers: auth });
  if (!r.ok) {
    const body = await r.text();
    console.error(`Submit ${sm}: HTTP ${r.status} ${body.slice(0, 400)}`);
    if (r.status === 403) console.error(`Add ${key.client_email} as an Owner of ${PROPERTY} in Search Console (Settings > Users and permissions).`);
    process.exitCode = 1;
    continue;
  }
  // Read it back: when Google last downloaded it, and any errors it reported.
  const info = await (await fetch(`${API}/sites/${site}/sitemaps/${encodeURIComponent(sm)}`, { headers: auth })).json();
  const urls = (info.contents ?? []).map((c) => `${c.type} submitted ${c.submitted ?? '?'}${c.indexed ? `, indexed ${c.indexed}` : ''}`).join('; ');
  console.log(`Submitted ${sm} to ${PROPERTY}. Last submitted ${info.lastSubmitted ?? 'now'}, last downloaded ${info.lastDownloaded ?? 'not yet'}, errors ${info.errors ?? 0}, warnings ${info.warnings ?? 0}.${urls ? ` ${urls}.` : ''}`);
}
