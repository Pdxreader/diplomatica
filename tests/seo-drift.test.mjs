import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, comparePage, readPage } from '../.claude/skills/seo-drift/scripts/seo-drift.mjs';

const page = ({ title = 'Japan Facts', robots = '', canonical = 'https://diplomatica.io/country/japan/', h1 = 'Japan', ld = '{"@graph":[{"@type":"WebPage","mainEntity":{"@type":"FAQPage"}}]}', langs = ['en', 'es'] } = {}) => readPage(`<html><head>
  <title>${title}</title><meta name="description" content="Facts &amp; figures">
  ${robots && `<meta name="robots" content="${robots}">`}${canonical && `<link rel="canonical" href="${canonical}">`}
  ${langs.map((l) => `<link rel="alternate" hreflang="${l}" href="/${l}/">`).join('')}<meta property="og:title" content="x">
  ${ld && `<script type="application/ld+json">${ld}</script>`}</head><body>${h1 && `<h1><span>${h1}</span></h1>`}<svg><title>Icon</title></svg><h2>People</h2></body></html>`);
const rules = (b, severity) => comparePage(page(), page(b)).filter((f) => !severity || f.severity === severity).map((f) => f.rule);

test('reads the fields search engines use', () => {
  const p = page();
  assert.equal(p.title, 'Japan Facts');
  assert.equal(p.description, 'Facts & figures');
  assert.deepEqual(p.h1, ['Japan']);
  assert.deepEqual(p.ld, ['FAQPage', 'WebPage']);
  assert.deepEqual(p.hreflang, ['en', 'es']);
});

test('an unchanged page has no findings', () => assert.deepEqual(rules({}), []));

test('changes that drop a page from search are critical', () => {
  assert.deepEqual(rules({ robots: 'noindex, follow' }, 'CRITICAL'), ['noindex added']);
  assert.deepEqual(rules({ canonical: '' }, 'CRITICAL'), ['canonical removed']);
  assert.deepEqual(rules({ canonical: 'https://diplomatica.io/' }, 'CRITICAL'), ['canonical changed']);
  assert.deepEqual(rules({ title: '' }, 'CRITICAL'), ['title removed']);
  assert.deepEqual(rules({ h1: '' }, 'CRITICAL'), ['h1 removed']);
  assert.deepEqual(rules({ h1: 'Welcome' }, 'CRITICAL'), ['h1 mostly rewritten']);
  assert.deepEqual(rules({ ld: '' }, 'CRITICAL'), ['structured data removed']);
  assert.deepEqual(rules({ ld: '{oops' }, 'CRITICAL'), ['structured data no longer parses']);
  assert.deepEqual(rules({ robots: 'max-image-preview: none' }), []);
});

test('edits are warnings', () => {
  assert.deepEqual(rules({ title: 'Japan' }, 'WARNING'), ['title changed']);
  assert.deepEqual(rules({ langs: ['en'] }, 'WARNING'), ['hreflang language lost']);
  assert.deepEqual(rules({ ld: '{"@type":"WebPage"}' }, 'WARNING'), ['structured data type lost']);
});

test('a page that vanishes is critical unless it was noindex', () => {
  assert.deepEqual(compare({ '/a': page(), '/b': page({ robots: 'noindex' }) }, { '/c': page() }).map((f) => [f.url, f.severity]), [['/a', 'CRITICAL'], ['/b', 'INFO'], ['/c', 'INFO']]);
});
