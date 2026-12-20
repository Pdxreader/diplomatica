#!/usr/bin/env node
// Tells Bing (and the other IndexNow engines) which URLs are new or changed.
// Run after a deploy: node scripts/indexnow.mjs [state-file]. Reads URLs from the live sitemaps.
//
// IndexNow is for changed URLs only. Until Dec 2026 every push to main resent all ~10,000
// sitemap URLs (126K submissions in four days, while Bing had indexed 16 pages), which Bing
// can treat as noise. Now the workflow keeps the last run's url -> lastmod map (state file,
// restored from the Actions cache) and sends only:
//   - URLs that weren't in the sitemaps last time (new pages), and
//   - URLs whose lastmod changed. Since Dec 2026 every sitemap lastmod is the date the page's
//     data really changed (src/lib/lastmod.js), except finance pages, whose rates change daily
//     and are left to the sitemap (DAILY), and pages with no data date, which carry no lastmod.
// The state remembers the build date it was saved under ('#build'). A URL whose old lastmod was
// that build date (the old scheme) only has its new real date recorded, so the switch to real
// dates doesn't resend every page.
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

// Pages whose content changes every day (exchange rates, coin prices): never resent.
export const DAILY = /^https:\/\/diplomatica\.io(?:\/[a-z]{2})?\/(?:finance|currencies|crypto)\//;
const BUILD_KEY = '#build';

/** The build date an older state was saved under: stored, or the most common lastmod in it. */
export function stateBuildDate(prev) {
  if (prev[BUILD_KEY]) return prev[BUILD_KEY];
  const n = {};
  for (const d of Object.values(prev)) if (d) n[d] = (n[d] ?? 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * Pick the URLs to submit.
 * prev: { [url]: lastmod, '#build': date } from the last run, or null when there is none.
 * current: { [url]: lastmod } from the live sitemaps now (lastmod null when a URL has none).
 */
export function selectUrls(prev, current) {
  if (!prev) return [];
  const prevBuild = stateBuildDate(prev);
  const out = [];
  for (const [url, lastmod] of Object.entries(current)) {
    if (url === BUILD_KEY) continue;
    if (!(url in prev)) { out.push(url); continue; }
    if (DAILY.test(url) || !lastmod || lastmod === prev[url]) continue;
    // An old build-date lastmod (old scheme, or a run that read the sitemap before the deploy):
    // just record the real date. Rarely this also skips a page whose real date happened to equal
    // the last run's build date; the sitemap still carries that change.
    if (prev[url] === prevBuild) continue;
    out.push(url);
  }
  return out;
}

async function main() {
  const stateFile = process.argv[2] || '.indexnow-state.json';
  const text = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.text(); };

  const index = parseSitemap(await text(`${SITE}/sitemap.xml`));
  const buildDate = index[0]?.lastmod ?? null; // the sitemap index still carries the build date
  const current = {};
  for (const child of index) for (const e of parseSitemap(await text(child.loc))) current[e.loc] = e.lastmod;

  const prev = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
  const urls = selectUrls(prev, current).slice(0, MAX_PER_RUN);
  console.log(`IndexNow: ${Object.keys(current).length} URLs in sitemaps, ${prev ? Object.keys(prev).length - (BUILD_KEY in prev) : 'no'} in last state, ${urls.length} new or changed`);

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
  fs.writeFileSync(stateFile, JSON.stringify({ ...current, [BUILD_KEY]: buildDate }));
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
