// Written analysis: every language has the same pages and tokens, every token has a
// number, and every claim the sentences rest on is still true in the data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analysisPairs, analysisAirports, analysisGroups, pairAnalysis, airportAnalysis, groupAnalysis, analysisCharts, chartSvg, longRun, analysisCountries, analysisGuides, placeAnalysis } from '../src/lib/analysis.js';
import { analysisText, pairAnalysisView, airportAnalysisView, groupAnalysisView, placeAnalysisView, analysisMarkdown } from '../src/i18n/analysis.js';
import { getLicenses, getSources } from '../src/lib/data.js';
import { translatedLangs } from '../src/i18n/strings/index.js';

const LANGS = ['en', ...translatedLangs()];
const tokens = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();

test('the claims behind each sentence are still true', () => {
  const all = [...analysisPairs().map(pairAnalysis), ...analysisAirports().map(airportAnalysis), ...analysisGroups().map(groupAnalysis), ...analysisCountries().map((id) => placeAnalysis('countries', id)), ...analysisGuides().map((id) => placeAnalysis('guides', id))];
  for (const a of all) a.checks.forEach((ok, i) => assert.ok(ok, `${a.slug ?? a.id}: check ${i} is no longer true, rewrite the text in every language`));
});

test('every language has the same pages, paragraphs and tokens', () => {
  const en = analysisText('en');
  assert.deepEqual(Object.keys(en.pairs).sort(), analysisPairs().sort());
  assert.deepEqual(Object.keys(en.airports).sort(), analysisAirports().sort());
  assert.deepEqual(Object.keys(en.groups).sort(), analysisGroups().sort());
  assert.deepEqual(Object.keys(en.countries).sort(), analysisCountries().sort());
  assert.deepEqual(Object.keys(en.guides).sort(), analysisGuides().sort());
  for (const lang of LANGS) {
    const t = analysisText(lang);
    assert.deepEqual(Object.keys(t.ui).sort(), Object.keys(en.ui).sort(), lang);
    assert.deepEqual(Object.keys(t.ui.metric).sort(), Object.keys(en.ui.metric).sort(), lang);
    for (const kind of ['pairs', 'airports', 'countries', 'guides']) {
      assert.deepEqual(Object.keys(t[kind]).sort(), Object.keys(en[kind]).sort(), lang);
      for (const [id, text] of Object.entries(en[kind])) {
        assert.equal(t[kind][id].length, text.length, `${lang} ${id}`);
        text.forEach((s, i) => assert.deepEqual(tokens(t[kind][id][i]), tokens(s), `${lang} ${id} part ${i}`));
      }
    }
  }
});

test('every page renders with no empty or zero figure, in every language', () => {
  for (const lang of LANGS) {
    const views = [...analysisPairs().map((s) => pairAnalysisView(s, lang)), ...analysisAirports().map((s) => airportAnalysisView(s, lang)), ...(lang === 'en' ? analysisGroups().map(groupAnalysisView) : []),
      ...analysisCountries().map((id) => placeAnalysisView('countries', id, lang)), ...analysisGuides().map((id) => placeAnalysisView('guides', id, lang))];
    for (const v of views) {
      const text = analysisMarkdown(v, '').join('\n');
      assert.doesNotMatch(text, /[{}]|undefined|NaN|null/, `${lang} ${v.heading}`);
      assert.doesNotMatch(v.paragraphs.join(' '), /(?<![\d.,٫])0\s?[%٪]| [—–] /, `${lang} ${v.heading}`);
    }
  }
});

test('each long-run series names a source and licence we hold', () => {
  assert.ok(getSources().get(longRun().source_id));
  for (const s of Object.values(longRun().series)) assert.ok(s.code && s.updated && getLicenses().get(s.license_id), s.code);
});

test('each chart is a labelled SVG that names its source', () => {
  for (const c of analysisCharts()) {
    const svg = chartSvg(c);
    assert.match(svg, /<title id="t">[^<]+<\/title>/);
    assert.match(svg, /Source: World Bank/);
    assert.doesNotMatch(svg, /NaN|undefined/);
  }
});
