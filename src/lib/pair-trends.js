// "Since 1990" on the country comparison pages without hand-written analysis: a chart, a
// then-and-now table and the few findings that stand out for that pair, worked out from the
// World Bank's yearly series (datasets/wb-wdi/pair-trends.json). A finding only appears when
// the data shows it, so two pages rarely make the same points:
//   cross   the higher figure moved from one place to the other, and has stayed there
//   ratio   the higher figure is many more (or fewer) times the lower one than it was
//   years   the gap in life expectancy grew or shrank by at least 1.5 years
//   change  growth in each place (GDP per person, or population where that is missing)
import fs from 'node:fs';
import path from 'node:path';
import { getPairs, getPair } from './versus.js';
import { hasPairAnalysis, lineChart, TITLES, NAMES } from './analysis.js';

let cache;
export const trendData = () => (cache ??= JSON.parse(fs.readFileSync(path.join(process.cwd(), 'datasets/wb-wdi/pair-trends.json'), 'utf8')));
// When the section was added or its wording last changed.
export const TRENDS_DATE = '2026-12-30';

const KEYS = ['g', 'p', 'l', 'f', 'c'];
const views = new Map();

// { slug, a, b, rows, findings, chart: series key, series } or null.
export function pairTrends(slug) {
  if (views.has(slug)) return views.get(slug);
  const pair = getPair(slug);
  let out = null;
  if (pair && !hasPairAnalysis(slug)) {
    const { a, b } = pair, S = trendData().series;
    const rows = KEYS.map((s) => {
      const [x, y] = [a, b].map((e) => S[s].values[e.iso3]);
      const years = x && y ? Object.keys(x).filter((k) => y[k] != null).sort() : [];
      // A trend needs a long run that is still current.
      if (years.length < 20 || +years.at(-1) < 2022) return null;
      return { s, years, y0: years[0], y1: years.at(-1), a: years.map((k) => x[k]), b: years.map((k) => y[k]) };
    }).filter(Boolean);
    if (rows.length >= 3) {
      const found = rows.map((r) => finding(r)).filter(Boolean).sort((x, y) => y.score - x.score).slice(0, 3);
      const base = rows.find((r) => r.s === 'g') ?? rows.find((r) => r.s === 'p');
      const grow = (v) => 100 * (v.at(-1) / v[0] - 1);
      const findings = [...found, ...(base ? [{ kind: 'change', s: base.s, y0: base.y0, y1: base.y1, a: grow(base.a), b: grow(base.b) }] : [])];
      out = { slug, a, b, rows, findings, chart: findings[0]?.s ?? rows[0].s, series: rows.map((r) => ({ key: r.s, ...S[r.s] })) };
    }
  }
  views.set(slug, out);
  return out;
}

function finding({ s, years, y0, y1, a, b }) {
  const lead = (i) => (a[i] === b[i] ? null : a[i] > b[i] ? 'a' : 'b');
  const n = years.length - 1, r = (i) => Math.max(a[i], b[i]) / Math.min(a[i], b[i]);
  const clear = (i) => (s === 'l' ? Math.abs(a[i] - b[i]) >= 0.5 : r(i) >= 1.03);
  if (lead(0) !== lead(n) && lead(0) && lead(n)) {
    if (!clear(0) || !clear(n)) return null;
    let i = n;
    while (i > 0 && lead(i - 1) === lead(n)) i--;
    // A change of place in the last couple of years may not last.
    return n - i < 3 ? null : { kind: 'cross', s, y0, year: years[i], from: lead(0), to: lead(n), score: 1 + Math.log(r(n)) };
  }
  if (s === 'l') {
    const d0 = Math.abs(a[0] - b[0]), d1 = Math.abs(a[n] - b[n]);
    return Math.abs(d1 - d0) < 1.5 ? null : { kind: 'years', s, y0, y1, d0, d1, lead: lead(n), wider: d1 > d0, score: Math.abs(d1 - d0) / 10 };
  }
  const change = Math.abs(Math.log(r(n) / r(0)));
  return change < 0.15 || r(0).toFixed(1) === r(n).toFixed(1) ? null : { kind: 'ratio', s, y0, y1, r0: r(0), r1: r(n), lead: lead(n), wider: r(n) > r(0), score: change };
}

export function trendChart(slug) {
  const t = pairTrends(slug);
  if (!t) return null;
  const r = t.rows.find((x) => x.s === t.chart);
  return { path: `/media/charts/${slug}-${NAMES[r.s]}-${r.y0}-${r.y1}.svg`, width: 1000, height: 560, metric: r.s, from: r.y0, to: r.y1, basedOn: `https://data.worldbank.org/indicator/${trendData().series[r.s].code}` };
}
export const trendCharts = () => getPairs().filter((p) => pairTrends(p.slug)).map((p) => ({ slug: p.slug, kind: 'trend', img: trendChart(p.slug) }));

export function trendSvg(slug) {
  const t = pairTrends(slug), r = t.rows.find((x) => x.s === t.chart), s = trendData().series[r.s];
  const all = [...r.a, ...r.b], top = Math.max(...all);
  const scale = r.s === 'p' ? 1e6 : 1, d = (v, small) => v.toLocaleString('en-US', { maximumFractionDigits: small ? 1 : 0 });
  const fmt = { g: (v) => `$${d(v)}`, p: (v) => `${d(v, top < 2e7)}M`, l: (v) => d(v, true), f: (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 }), c: (v) => `${top < 2 ? Number(v.toFixed(2)) : d(v, true)} t` }[r.s];
  const line = (e, v) => ({ name: e.name, pts: r.years.map((y, i) => [+y, v[i] / scale]) });
  return lineChart({
    title: `${t.a.name} and ${t.b.name}: ${TITLES[r.s][0].toLowerCase().replace('gdp', 'GDP')}`, sub: TITLES[r.s][1], fmt,
    lines: [line(t.a, r.a), line(t.b, r.b)], base: r.s === 'l' ? Math.floor((Math.min(...all) - 1) / 10) * 10 : 0,
    source: `World Bank WDI, ${s.code}, updated ${s.updated} (CC BY 4.0)`,
  });
}
