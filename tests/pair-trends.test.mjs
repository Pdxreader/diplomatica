// "Since 1990" on comparison pages: every finding is true in the data, every language
// renders it, and the pages do not all say the same thing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPairs } from '../src/lib/versus.js';
import { hasPairAnalysis } from '../src/lib/analysis.js';
import { pairTrends, trendCharts, trendSvg, trendData, TRENDS_DATE } from '../src/lib/pair-trends.js';
import { pairTrendsView, trendText } from '../src/i18n/pair-trends.js';
import { analysisMarkdown } from '../src/i18n/analysis.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { getSources } from '../src/lib/data.js';
import { yearlyRates, crossSeries, pairPaths } from '../src/lib/finance.js';

const LANGS = ['en', ...translatedLangs()];
const trends = getPairs().map((p) => pairTrends(p.slug)).filter(Boolean);

test('every pair without written analysis has a section, except those the World Bank does not cover', () => {
  const none = getPairs().filter((p) => !hasPairAnalysis(p.slug) && !pairTrends(p.slug)).map((p) => p.slug);
  assert.ok(none.every((s) => s.includes('taiwan')), none.join(' '));
  assert.ok(getPairs().filter((p) => hasPairAnalysis(p.slug)).every((p) => pairTrends(p.slug) === null));
});

test('findings hold in the data', () => {
  for (const t of trends) for (const f of t.findings) {
    const S = trendData().series[f.s].values, x = S[t.a.iso3], y = S[t.b.iso3];
    const hi = (k) => (x[k] > y[k] ? 'a' : 'b'), ratio = (k) => Math.max(x[k], y[k]) / Math.min(x[k], y[k]);
    if (f.kind === 'cross') {
      assert.equal(hi(f.y0), f.from, t.slug);
      for (const k of Object.keys(x).filter((k) => k >= f.year && y[k] != null)) assert.equal(hi(k), f.to, `${t.slug} ${f.s} ${k}`);
      assert.notEqual(f.from, f.to);
    }
    if (f.kind === 'ratio') { assert.equal(hi(f.y0), f.lead); assert.equal(hi(f.y1), f.lead); assert.equal(ratio(f.y1) > ratio(f.y0), f.wider, t.slug); }
    if (f.kind === 'years') { assert.equal(hi(f.y1), f.lead); assert.equal(Math.abs(x[f.y1] - y[f.y1]) > Math.abs(x[f.y0] - y[f.y0]), f.wider, t.slug); }
  }
});

test('pages do not repeat one set of findings', () => {
  const sets = Map.groupBy(trends, (t) => t.findings.map((f) => f.kind + f.s).join());
  assert.ok(Math.max(...[...sets.values()].map((x) => x.length)) <= trends.length / 8);
});

test('every language has the same strings and renders every page', () => {
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(trendText(lang)), Object.keys(trendText('en')), lang);
    for (const t of trends) {
      const text = analysisMarkdown(pairTrendsView(t.slug, lang), '').join('\n');
      assert.doesNotMatch(text, /[{}]|undefined|NaN|null| [—–] /, `${lang} ${t.slug}`);
    }
  }
});

test('charts and series name their source, and the licence allows reuse', () => {
  assert.ok(getSources().get(trendData().source_id));
  assert.match(TRENDS_DATE, /^\d{4}-\d{2}-\d{2}$/);
  for (const s of Object.values(trendData().series)) assert.equal(s.license_id, 'cc-by-4.0', s.code);
  for (const c of trendCharts()) assert.match(trendSvg(c.slug), /World Bank WDI, [A-Z0-9.]+, updated .*CC BY 4\.0/);
  assert.equal(new Set(trendCharts().map((c) => c.img.path)).size, trends.length);
});

test('yearly exchange rates: averages sit between the low and the high', () => {
  const { years, biggest } = yearlyRates([['2024-01-02', 1], ['2024-02-01', 3], ['2025-01-02', 4]]);
  assert.deepEqual(years.map((y) => [y.key, y.avg, y.change]), [['2024', 2, null], ['2025', 4, 100]]);
  assert.equal(biggest.key, '2024-02');
  for (const p of pairPaths()) for (const y of yearlyRates(crossSeries(...p.split('-to-').map((c) => c.toUpperCase()))).years) assert.ok(y.lo <= y.avg && y.avg <= y.hi, p);
});
