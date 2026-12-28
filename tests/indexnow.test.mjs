import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSitemap, selectUrls, stateBuildDate } from '../scripts/indexnow.mjs';

test('IndexNow sends nothing without a previous state', () => {
  assert.deepEqual(selectUrls(null, { 'https://diplomatica.io/': '2026-12-16' }, '2026-12-16'), []);
});

test('IndexNow sends new URLs and real data-date changes, not build-date churn', () => {
  const prev = { a: '2026-12-15', c: '2026-12-10', d: '2026-12-12', e: '2026-12-15', '#build': '2026-12-15' };
  const current = { a: '2026-12-16', b: '2026-12-16', c: '2026-12-14', d: '2026-12-12', e: null };
  // a: old lastmod was the build date; b: new; c: data date changed; d: unchanged; e: no lastmod now
  assert.deepEqual(selectUrls(prev, current), ['b', 'c']);
});

test('IndexNow never resends daily finance pages, only new ones', () => {
  const u = 'https://diplomatica.io/ja/currencies/jpy/';
  const prev = { [u]: '2026-12-15', '#build': '2026-12-14' };
  assert.deepEqual(selectUrls(prev, { [u]: '2026-12-16' }), []);
  assert.deepEqual(selectUrls(prev, { [u]: '2026-12-16', 'https://diplomatica.io/crypto/new-coin/': '2026-12-16' }), ['https://diplomatica.io/crypto/new-coin/']);
});

test('IndexNow switch to real lastmods does not resend every page', () => {
  // Old state (no '#build'): most URLs carried the build date 2026-12-19.
  const prev = { p1: '2026-12-19', p2: '2026-12-19', p3: '2026-12-19', c1: '2026-12-13' };
  assert.equal(stateBuildDate(prev), '2026-12-19');
  const current = { p1: '2026-12-08', p2: '2026-12-11', p3: null, c1: '2026-12-18' };
  assert.deepEqual(selectUrls(prev, current), ['c1']);
});

test('IndexNow parses sitemap indexes and url sets', () => {
  const idx = parseSitemap('<sitemapindex><sitemap><loc>https://x/s1.xml</loc><lastmod>2026-12-16</lastmod></sitemap></sitemapindex>');
  assert.deepEqual(idx, [{ loc: 'https://x/s1.xml', lastmod: '2026-12-16' }]);
  const set = parseSitemap('<urlset><url><loc>https://x/a/</loc><lastmod>2026-12-13</lastmod><priority>0.8</priority><image:image><image:loc>https://x/i.jpg</image:loc></image:image></url></urlset>');
  assert.deepEqual(set, [{ loc: 'https://x/a/', lastmod: '2026-12-13' }]);
});
