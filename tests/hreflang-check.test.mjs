import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, codeProblem, readPage } from '../.claude/skills/seo-hreflang/scripts/hreflang-check.mjs';

const S = 'https://diplomatica.io';
const ALT = [['en', `${S}/a/`], ['ja', `${S}/ja/a/`], ['x-default', `${S}/a/`]];
const JA = '日本の人口は約一億二千万人です。'.repeat(20);
const page = ({ lang, path, alt = ALT, robots = '', title = `Title ${lang}`, desc = `About ${lang}`, h2 = 2, ld = 'FAQPage', body = lang === 'ja' ? JA : 'Text' }) => [`${S}${path}`, readPage(`<html lang="${lang}"><head><title>${title}</title><meta name="description" content="${desc}"><link rel="canonical" href="${S}${path}">
  ${robots && `<meta name="robots" content="${robots}">`}${alt.map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${h}">`).join('')}<script type="application/ld+json">{"@type":"${ld}"}</script></head>
  <body><main>${'<h2>x</h2>'.repeat(h2)}<p>${body}</p></main></body></html>`)];
const run = (en = {}, ja = {}) => check(new Map([page({ lang: 'en', path: '/a/', ...en }), page({ lang: 'ja', path: '/ja/a/', ...ja })])).map((f) => f.rule);

test('a correct pair has no findings', () => assert.deepEqual(run(), []));

test('broken hreflang sets are found', () => {
  assert.ok(run({}, { alt: ALT.slice(1, 2) }).includes('alternate does not link back'));
  assert.ok(run({}, { alt: [ALT[0], ALT[2]] }).includes('does not list itself'));
  assert.ok(run({ alt: ALT.slice(0, 2) }).includes('no x-default'));
  assert.ok(run({}, { robots: 'noindex' }).includes('alternate is noindex'));
  assert.ok(run({ alt: [...ALT, ['fr', `${S}/fr/a/`]] }).includes('alternate does not exist'));
  assert.ok(run({}, { lang: 'fr' }).includes('<html lang> does not match its hreflang'));
});

test('translations that fall behind English are found', () => {
  assert.deepEqual(run({}, { h2: 1 }), ['different number of h2 sections from English']);
  assert.deepEqual(run({}, { desc: 'About en' }), ['description is still in English']);
  assert.deepEqual(run({}, { ld: 'WebPage' }), ['structured data type missing from the translation']);
  assert.deepEqual(run({}, { body: 'This text was never translated. '.repeat(20) }), ['text looks untranslated']);
});

test('hreflang codes', () => {
  for (const ok of ['en', 'pt-BR', 'zh-Hant', 'zh-Hans-US', 'x-default']) assert.equal(codeProblem(ok), null, ok);
  for (const bad of ['eng', 'jp', 'en-uk', 'en-UK', 'es-LA1', 'fr-EU', 'EN']) assert.ok(codeProblem(bad), bad);
});
