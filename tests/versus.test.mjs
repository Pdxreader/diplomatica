// Country vs country pages: the curated list, the rows and answers, and translations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPairs, getPair, findPair, comparePath, pairRows, pairHeadlines, pairGdp, pairIndexable } from '../src/lib/versus.js';
import { pairView } from '../src/components/versus/view.js';
import { versusStrings, VERSUS_LANGS } from '../src/i18n/versus.js';
import { translatedLangs } from '../src/i18n/strings/index.js';

test('curated pairs: real places, no duplicates in either order, file budget kept', () => {
  const pairs = getPairs();
  assert.ok(pairs.length >= 80, `only ${pairs.length} pairs`);
  // 9 languages + Markdown + JSON per pair; keep well under Cloudflare's 20,000-file limit.
  assert.ok(pairs.length * 11 <= 1500, `${pairs.length} pairs is ${pairs.length * 11} files`);
  const seen = new Set();
  for (const p of pairs) {
    assert.notEqual(p.a.id, p.b.id, p.slug);
    const key = [p.a.id, p.b.id].sort().join('|');
    assert.ok(!seen.has(key), `duplicate pair ${p.slug}`);
    seen.add(key);
  }
});

test('lookup works in both orders and falls back to the tool', () => {
  assert.equal(findPair('south-korea', 'japan').slug, 'japan-vs-south-korea');
  assert.equal(comparePath('south-korea', 'japan'), '/compare/japan-vs-south-korea/');
  assert.equal(comparePath('fiji', 'tonga'), '/compare/?a=fiji&b=tonga');
});

test('rows carry both sides and flag mixed years or sources', () => {
  const p = getPair('japan-vs-south-korea');
  const rows = pairRows(p);
  assert.ok(rows.length > 30);
  assert.ok(rows.some((r) => r.key === 'people.population' && r.both));
  for (const r of rows.filter((x) => x.diffYears)) assert.notEqual(String(r.a.period).slice(0, 4), String(r.b.period).slice(0, 4));
  const h = pairHeadlines(p);
  assert.deepEqual(h.map((x) => x.id), ['population', 'area', 'economy', 'income', 'life']);
  assert.equal(h[0].lead, 'a');
  for (const pair of getPairs()) assert.ok(pairIndexable(pair), `${pair.slug} has too few shared figures`);
});

test('answers quote figures with their year in every language', () => {
  const p = getPair('japan-vs-south-korea');
  for (const lang of VERSUS_LANGS) {
    const v = pairView(p, lang);
    assert.equal(v.headlines.length, 5, lang);
    for (const h of v.headlines) {
      // Area comes from the Factbook, which gives no year for it.
      if (h.id !== 'area') assert.match(h.a, /2025|2024|2023/, `${lang} ${h.id}: ${h.a}`);
      assert.doesNotMatch(h.a, /undefined|NaN|null/, `${lang} ${h.id}`);
    }
    assert.ok(v.rows.every((r) => r.label), lang);
    assert.ok(v.sources.length > 0 && v.sources.every((s) => s.licenses.length), lang);
  }
});

test('versus strings exist in every language with the same keys', () => {
  const keys = (o) => Object.keys(o).sort().join(',');
  const en = versusStrings('en');
  for (const l of translatedLangs()) assert.ok(VERSUS_LANGS.includes(l), l);
  for (const l of VERSUS_LANGS) {
    const S = versusStrings(l);
    assert.equal(keys(S), keys(en), l);
    for (const k of ['q', 'a', 'groups', 'gdp']) assert.equal(keys(S[k]), keys(en[k]), `${l}.${k}`);
  }
});

test('GDP rows always compare the same year from the same publisher', () => {
  for (const pair of getPairs()) {
    for (const r of pairGdp(pair)) {
      assert.equal(String(r.a.period), String(r.b.period), pair.slug);
      assert.equal(r.a.source_id, r.b.source_id, pair.slug);
    }
  }
  const p = getPair('france-vs-germany');
  const nominal = pairGdp(p).filter((r) => r.key === 'economy.gdp_nominal');
  assert.ok(nominal.length >= 3);
  assert.deepEqual(nominal.map((r) => r.period), nominal.map((r) => r.period).sort().reverse());
  for (const lang of VERSUS_LANGS) {
    const v = pairView(p, lang);
    assert.ok(v.gdp.rows.length >= 6, lang);
    assert.doesNotMatch(JSON.stringify([v.gdp.h, v.gdp.note, v.gdp.rows.map((r) => [r.label, r.year, r.cells, r.source])]), /undefined|NaN|null/, lang);
  }
});
