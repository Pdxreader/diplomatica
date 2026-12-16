import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSitemap, selectUrls } from '../scripts/indexnow.mjs';

test('IndexNow sends nothing without a previous state', () => {
  assert.deepEqual(selectUrls(null, { 'https://diplomatica.io/': '2026-12-16' }, '2026-12-16'), []);
});

test('IndexNow sends new URLs and real data-date changes, not build-date churn', () => {
  const prev = { a: '2026-12-15', c: '2026-12-10', d: '2026-12-15' };
  const current = { a: '2026-12-16', b: '2026-12-16', c: '2026-12-14', d: '2026-12-15' };
  // a: only the build date moved; b: new; c: country data date changed; d: unchanged
  assert.deepEqual(selectUrls(prev, current, '2026-12-16'), ['b', 'c']);
});

test('IndexNow parses sitemap indexes and url sets', () => {
  const idx = parseSitemap('<sitemapindex><sitemap><loc>https://x/s1.xml</loc><lastmod>2026-12-16</lastmod></sitemap></sitemapindex>');
  assert.deepEqual(idx, [{ loc: 'https://x/s1.xml', lastmod: '2026-12-16' }]);
  const set = parseSitemap('<urlset><url><loc>https://x/a/</loc><lastmod>2026-12-13</lastmod><priority>0.8</priority><image:image><image:loc>https://x/i.jpg</image:loc></image:image></url></urlset>');
  assert.deepEqual(set, [{ loc: 'https://x/a/', lastmod: '2026-12-13' }]);
});
