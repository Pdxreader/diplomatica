// Planned bulk data license (/bulk-data-license/): text in every language with the same
// keys, the pack only holds rows whose license allows commercial use (never Wikidata,
// news-reported facts, World Bank third-party series or CoinGecko), the sample file only
// holds pack rows, and the page shows launch prices without a checkout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { bulkStrings, BULK_LANGS } from '../src/i18n/bulk-license.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { PLANS as API_PLANS } from '../src/lib/plans.js';
import { bulkPack, bulkSampleCsv, bulkSvg, PLANS, SAMPLE_IDS, BULK_CARD, BULK_HERO, bulkRowsSvg } from '../src/lib/bulk-license.js';
import { getLicenses } from '../src/lib/data.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const shape = (v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);
const X = { rows: '1', places: '2', fields: '3', sources: '4', thirdParty: '5', wikidata: '6', news: '7', notCarried: 'A, B' };

test('bulk license text exists in English and every translated language, with the same keys', () => {
  assert.deepEqual([...BULK_LANGS].sort(), ['en', ...translatedLangs()].sort());
  const en = bulkStrings('en');
  for (const l of translatedLangs()) {
    const B = bulkStrings(l);
    assert.deepEqual(shape(B), shape(en), `bulk license strings for ${l} differ from English`);
    for (const k of ['h1', 'title', 'imageAlt', 'lede', 'status', 'heroAlt', 'rowsAlt', 'ctaJoin']) assert.notEqual(B[k], en[k], `${l}.${k} is not translated`);
    assert.equal(B.why.length, en.why.length);
    assert.equal(B.out(X).length, en.out(X).length);
    assert.equal(B.qa(X).length, en.qa(X).length);
    for (const pl of PLANS) assert.ok(B.plans[pl.id]?.[0] && B.plans[pl.id]?.[1], `${l}: plan ${pl.id}`);
    for (const k of ['status', 'contact']) assert.ok(B[k].includes('{email}'), `${l}.${k} has the contact address`);
  }
});

test('the pack only holds rows whose license allows commercial use', () => {
  const licenses = getLicenses();
  const p = bulkPack();
  assert.ok(p.rows > 50000, `pack has ${p.rows} rows`);
  for (const r of p.kept) assert.equal(licenses.get(r.license_id)?.commercial, 'yes', `${r.source_id} ${r.license_id}`);
  const ids = new Set(p.kept.map((r) => r.source_id));
  for (const s of ['coingecko', 'wikidata-leaders', 'wikidata-groups', 'ap-election-calls', 'war-casualty-estimates']) assert.ok(!ids.has(s), `${s} must not be in the pack`);
  assert.ok(!p.kept.some((r) => r.license_id === 'wdi-third-party'));
  assert.ok(p.leftOut.thirdParty > 0 && p.leftOut.total >= p.leftOut.thirdParty);
  assert.equal(p.sources.reduce((a, s) => a + s.rows, 0), p.rows);
});

test('the free sample holds only pack rows for the sample countries', () => {
  const csv = bulkSampleCsv().trim().split('\n');
  assert.match(csv[0], /^row_id,entity_id,.*field_key,.*tags,audience,.*source_id,license_id,attribution_required/);
  const ok = new Set(SAMPLE_IDS);
  const licenses = getLicenses();
  // Rows start with "row_id,entity_id,"; other lines are continuations of quoted text.
  const starts = csv.slice(1).map((l) => l.match(/^[0-9a-f]{16}(?:-\d+)?,([a-z0-9-]+),/)?.[1]).filter(Boolean);
  assert.ok(starts.length > 100);
  for (const entity of starts) assert.ok(ok.has(entity), `sample row for ${entity}`);
  assert.ok(csv.slice(1).every((l) => !/,(wdi-third-party|cc0-community|facts-cited|coingecko-api),/.test(l)));
  assert.ok(Buffer.byteLength(bulkSampleCsv()) < 1_000_000, 'sample stays under 1 MB');
  assert.ok(licenses.size > 0);
});

test('small offers come first, and the API plan matches the pricing page', () => {
  assert.deepEqual(PLANS.map((p) => p.id), ['starter', 'builder', 'team', 'custom']);
  assert.equal(PLANS[1].from, API_PLANS.builder.price.monthly);
  for (const p of PLANS) assert.ok(p.to == null || p.to <= 2000, `${p.id}: no large list price while nothing is on sale`);
  for (const l of BULK_LANGS) {
    const B = bulkStrings(l);
    assert.deepEqual(Object.keys(B.plans), PLANS.map((p) => p.id), l);
    assert.ok(B.desc({ ...X, starter: '$199' }).includes('$199') && B.qa({ ...X, starter: '$199', builder: '$29' })[1][1].includes('$29'), `${l}: prices come from the plan list`);
  }
});

test('launch prices only, no checkout, share card and chart exist', () => {
  const page = fs.readFileSync(path.join(ROOT, 'src/components/bulk/BulkLicensePage.astro'), 'utf8');
  assert.ok(!/stripe|checkout|"Offer"|'Offer'/i.test(page.replace(/no checkout/gi, '')), 'no checkout or Offer markup on a page that sells nothing yet');
  assert.ok(fs.existsSync(path.join(ROOT, `public/media/cards/${BULK_CARD}.jpg`)));
  for (const f of [BULK_HERO.path, BULK_HERO.small]) assert.ok(fs.existsSync(path.join(ROOT, 'public', f)), f);
  assert.match(bulkRowsSvg(), /people\.population/);
  assert.match(bulkSvg(), /^<svg[\s\S]*<\/svg>$/);
});

test('the committed add-on summary holds counts only, never names', () => {
  const p = path.join(ROOT, 'data/pack-extras-summary.json');
  if (!fs.existsSync(p)) return;
  const text = fs.readFileSync(p, 'utf8');
  assert.ok(!/"(name|alt_names|addresses|side_a|buyer)"/.test(text), 'no names in the summary');
  for (const a of Object.values(JSON.parse(text).addons)) assert.equal(typeof a.rows, 'number');
});
