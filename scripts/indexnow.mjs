#!/usr/bin/env node
// Tells Bing (and the other IndexNow engines) which URLs exist or changed.
// Run after a deploy: node scripts/indexnow.mjs. Reads URLs from the live sitemaps.
const SITE = 'https://diplomatica.io';
const KEY = 'e1cdbb7ea9e76ebbb6beec10707cc1dd';

const text = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.text(); };
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const children = locs(await text(`${SITE}/sitemap.xml`));
const urls = (await Promise.all(children.map(async (c) => locs(await text(c))))).flat();
for (let i = 0; i < urls.length; i += 10000) {
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'diplomatica.io', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`IndexNow: ${urls.slice(i, i + 10000).length} URLs, HTTP ${r.status}`);
  if (r.status >= 400) process.exitCode = 1;
}
