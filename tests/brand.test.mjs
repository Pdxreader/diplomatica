// Brand guide (/brand/): text in every language with the same keys, every logo has alt
// text in every language, the files the page links to exist, the colors quoted in the
// answers match the tokens, and the brand colors keep readable contrast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { brandStrings, BRAND_LANGS } from '../src/i18n/brand.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { COLORS, COLOR, LOGO_FILES, KIT_ZIP, X_HEADER, BRAND_CARD, SOCIAL_SIZES, contrast } from '../src/lib/brand.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const shape = (v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);

test('brand text exists in English and every translated language, with the same keys', () => {
  assert.deepEqual([...BRAND_LANGS].sort(), ['en', ...translatedLangs()].sort());
  const en = shape(brandStrings('en'));
  for (const l of translatedLangs()) {
    assert.deepEqual(shape(brandStrings(l)), en, `brand strings for ${l} differ from English`);
    for (const k of ['h1', 'title', 'imageAlt', 'headerAlt', 'lede']) assert.notEqual(brandStrings(l)[k], brandStrings('en')[k], `${l}.${k} is not translated`);
  }
});

test('every logo, color and size has a label and alt text in every language', () => {
  for (const l of BRAND_LANGS) {
    const B = brandStrings(l);
    for (const f of LOGO_FILES) assert.ok(B.logos[f.id] && B.logoAlt[f.id]?.length > 20, `${l}: ${f.id}`);
    for (const c of COLORS) assert.ok(B.colors[c.key]?.[0] && B.colors[c.key]?.[1], `${l}: color ${c.key}`);
    for (const s of SOCIAL_SIZES) assert.ok(B.sizes[s.key]?.[0], `${l}: size ${s.key}`);
    assert.equal(B.facts(261).length, 7);
    assert.match(B.download(480), /480/);
  }
});

test('files the page links to exist in public/', () => {
  const pub = (p) => path.join(ROOT, 'public', p);
  for (const f of LOGO_FILES) for (const ext of ['svg', 'png']) assert.ok(fs.existsSync(pub(`brand/${f.file}.${ext}`)), `${f.file}.${ext}`);
  for (const p of [KIT_ZIP, X_HEADER.path, BRAND_CARD.path, '/fonts/OFL.txt', '/fonts/inter-display-semibold.woff2', '/fonts/jetbrains-mono-regular.woff2']) assert.ok(fs.existsSync(pub(p)), p);
});

test('hex codes quoted in the answers are brand colors', () => {
  const known = new Set(COLORS.map((c) => c.hex));
  for (const l of BRAND_LANGS) {
    for (const [, a] of brandStrings(l).qa) for (const hex of a.match(/#[0-9a-f]{6}/g) ?? []) assert.ok(known.has(hex), `${l}: ${hex}`);
  }
});

test('text colors on brand backgrounds pass WCAG AA', () => {
  for (const [fg, bg] of [['cream', 'deepTeal'], ['cream', 'night'], ['gold', 'night'], ['signalTeal', 'night'], ['ink', 'cream'], ['siteTeal', 'cream']]) {
    assert.ok(contrast(COLOR[fg], COLOR[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(COLOR[fg], COLOR[bg]).toFixed(2)}`);
  }
});

test('social links: text in every language, live profiles in Organization sameAs', async () => {
  const { SOCIAL, SOCIAL_ICONS, SOCIAL_URLS } = await import('../src/lib/social.js');
  const { socialStrings, SOCIAL_LANGS } = await import('../src/i18n/social.js');
  const { ORG } = await import('../src/lib/seo.js');
  assert.deepEqual([...SOCIAL_LANGS].sort(), ['en', ...translatedLangs()].sort());
  for (const s of SOCIAL) {
    assert.ok(SOCIAL_ICONS[s.key], `icon for ${s.key}`);
    if (s.url) assert.match(s.url, /^https:\/\//);
  }
  assert.ok(SOCIAL_URLS.includes('https://x.com/DiplomaticaIO'));
  assert.deepEqual(ORG.sameAs, SOCIAL_URLS);
  for (const l of SOCIAL_LANGS) assert.ok(socialStrings(l).label && socialStrings(l).soon('X').includes('X'));
});
