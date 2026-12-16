#!/usr/bin/env node
// Tells Bing (and the other IndexNow engines) which URLs are new or changed.
// Run after a deploy: node scripts/indexnow.mjs [state-file]. Reads URLs from the live sitemaps.
//
// IndexNow is for changed URLs only. Until Dec 2026 every push to main resent all ~10,000
// sitemap URLs (126K submissions in four days, while Bing had indexed 16 pages), which Bing
// can treat as noise. Now the workflow keeps the last run's url -> lastmod map (state file,
// restored from the Actions cache) and sends only:
//   - URLs that weren't in the sitemaps last time (new pages), and
//   - URLs whose lastmod changed, when that lastmod is a real date (country pages use the
//     date their data last changed). Most other pages carry the build date, which moves on
//     every deploy, so a change there alone doesn't count.
// With no state file (first run, or an expired cache) it saves the state and sends nothing,
// because every URL was already submitted by the old script.
import fs from 'node:fs';

const SITE = 'https://diplomatica.io';
const KEY = 'e1cdbb7ea9e76ebbb6beec10707cc1dd';
const MAX_PER_RUN = 10000;

/** Parse a sitemap into [{ loc, lastmod }]. */
export function parseSitemap(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>|<sitemap>([\s\S]*?)<\/sitemap>/g)].map((m) => {
    const block = m[1] ?? m[2];
    return { loc: block.match(/<loc>([^<]+)<\/loc>/)?.[1], lastmod: block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? null };
  }).filter((e) => e.loc);
}

/**
 * Pick the URLs to submit.
 * prev: { [url]: lastmod } from the last run, or null when there is none.
 * current: { [url]: lastmod } from the live sitemaps now.
 * buildDate: the sitemap index's lastmod (the date most pages carry).
 */
export function selectUrls(prev, current, buildDate) {
  if (!prev) return [];
  const out = [];
  for (const [url, lastmod] of Object.entries(current)) {
    if (!(url in prev)) out.push(url);
    else if (lastmod && lastmod !== buildDate && lastmod !== prev[url]) out.push(url);
  }
  return out;
}

async function main() {
  const stateFile = process.argv[2] || '.indexnow-state.json';
  const text = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.text(); };

  const index = parseSitemap(await text(`${SITE}/sitemap.xml`));
  const buildDate = index[0]?.lastmod ?? null;
  const current = {};
  for (const child of index) for (const e of parseSitemap(await text(child.loc))) current[e.loc] = e.lastmod;

  const prev = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
  const urls = selectUrls(prev, current, buildDate).slice(0, MAX_PER_RUN);
  console.log(`IndexNow: ${Object.keys(current).length} URLs in sitemaps, ${prev ? Object.keys(prev).length : 'no'} in last state, ${urls.length} new or changed`);

  if (urls.length) {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: 'diplomatica.io', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls }),
    });
    console.log(`IndexNow: sent ${urls.length} URLs, HTTP ${r.status}`);
    if (r.status >= 400) { process.exitCode = 1; return; } // keep the old state so the next run retries
    for (const u of urls.slice(0, 20)) console.log(`  ${u}`);
  }
  fs.writeFileSync(stateFile, JSON.stringify(current));
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
