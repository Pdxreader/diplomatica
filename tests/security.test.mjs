// Military, conflict and risk content lives in its own section (/security/ and
// /country/<id>/security/), kept off the main country pages, the header and footer, and
// the elementary and middle school lessons, but still in the sitemap, API and Markdown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getEntity, isSecurityKey, pageUrl, SITE, getFields } from '../src/lib/data.js';
import { SITEMAPS } from '../src/lib/sitemaps.js';
import { LESSONS } from '../src/lib/lessons.js';

const SECURITY_PATHS = /\/(security|conflicts|risk|military-service|sanctions)\/|#(risk|military|conflict|sanctions)/;

test('military, conflict, terrorism, risk and transnational fields are security fields', () => {
  for (const k of ['military.expenditures', 'conflict.deaths_total', 'conflict.military_death_estimates', 'military.conscription', 'sanctions.country_programs', 'sanctions.us_programs']) assert.ok(isSecurityKey(k), k);
  for (const k of ['people.population', 'economy.gdp_ppp', 'government.capital', 'travel.us_advisory_level']) assert.ok(!isSecurityKey(k), k);
  assert.ok(getFields().some((f) => f.category === 'transnational' && isSecurityKey(f.key)));
});

test('fact links point to the security page for security fields only', () => {
  const ua = getEntity('ukraine');
  assert.equal(pageUrl(ua, 'conflict.deaths_total'), `${SITE}/country/ukraine/security/#conflict.deaths_total`);
  assert.equal(pageUrl(ua, 'people.population'), `${SITE}/country/ukraine/#people.population`);
  assert.equal(pageUrl(ua), `${SITE}/country/ukraine/`);
});

test('security pages stay in the sitemap', () => {
  const pages = SITEMAPS.pages().map(([p]) => p);
  for (const p of ['/security/', '/conflicts/', '/risk/', '/military-service/', '/sanctions/']) assert.ok(pages.includes(p), p);
  const sec = SITEMAPS.security().map(([p]) => p);
  assert.ok(sec.includes('/country/ukraine/security/') && sec.length > 150, `${sec.length} security pages`);
});

test('header and footer do not link into the security section', () => {
  const base = fs.readFileSync('src/layouts/Base.astro', 'utf8');
  assert.ok(!SECURITY_PATHS.test(base));
});

test('elementary and middle lessons never link into the security section', () => {
  for (const l of LESSONS.filter((x) => x.level !== 'high')) {
    assert.ok(!SECURITY_PATHS.test(JSON.stringify(l)), l.slug);
  }
});
