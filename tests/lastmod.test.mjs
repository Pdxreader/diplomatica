import test from 'node:test';
import assert from 'node:assert/strict';
import { pageLastmod, dataDate, fieldUpdated, sourceDate, childLastmod } from '../src/lib/lastmod.js';
import { countryUpdated, BUILD_DATE } from '../src/lib/seo.js';
import { ANALYSIS_DATE } from '../src/lib/analysis.js';
import { SITEMAPS } from '../src/lib/sitemaps.js';

test('sitemap lastmod is the data date, the same in every language', () => {
  assert.equal(pageLastmod('/country/japan/'), countryUpdated('japan'));
  assert.equal(pageLastmod('/ja/country/japan/'), countryUpdated('japan'));
  assert.equal(pageLastmod('/rank/people.population/'), fieldUpdated('people.population'));
  assert.equal(pageLastmod('/de/rank/people.population/'), pageLastmod('/rank/people.population/'));
  assert.equal(pageLastmod('/airports/france/'), sourceDate('ourairports'));
  // Pages with written analysis carry the date it was written, in every language.
  assert.ok(pageLastmod('/airports/japan/') >= ANALYSIS_DATE);
  assert.equal(pageLastmod('/ja/airports/japan/'), pageLastmod('/airports/japan/'));
  assert.equal(pageLastmod('/'), dataDate());
  assert.equal(pageLastmod('/currencies/jpy/'), BUILD_DATE);
  assert.equal(pageLastmod('/brand/'), null);
});

test('every sitemap lastmod is a valid date, not in the future', () => {
  for (const fn of Object.values(SITEMAPS)) {
    for (const [p] of fn()) {
      const d = pageLastmod(p);
      if (d == null) continue;
      assert.match(d, /^\d{4}-\d{2}-\d{2}$/, p);
      assert.ok(d <= BUILD_DATE, `${p} ${d}`);
    }
  }
});

test('sitemap index children report their newest page date, not the build date', () => {
  assert.equal(childLastmod(['/country/japan/', '/country/france/']), [countryUpdated('japan'), countryUpdated('france')].sort().at(-1));
  assert.equal(childLastmod(['/brand/']), null);
  assert.equal(childLastmod([]), null);
  // Only sitemaps whose pages really change daily (finance rates) should carry the build date.
  const daily = Object.entries(SITEMAPS).filter(([, fn]) => childLastmod(fn().map(([p]) => p)) === BUILD_DATE).map(([k]) => k);
  assert.ok(daily.length < Object.keys(SITEMAPS).length, `every child claims ${BUILD_DATE}: ${daily.join(', ')}`);
});
