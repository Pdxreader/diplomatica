// One curated country vs country comparison: both places' latest figure for every
// compared field, each in the API fact shape (source, license, period, cite), with
// flags where the two describe different years or come from different sources.
import { getPairs, getPair, pairRows, pairGdp } from '../../../lib/versus.js';
import { pairAnalysis, longRun } from '../../../lib/analysis.js';
import { pairTrends, trendData } from '../../../lib/pair-trends.js';
import { SITE, fact } from '../../../lib/data.js';

export function getStaticPaths() {
  return getPairs().map((p) => ({ params: { pair: p.slug } }));
}

export function GET({ params }) {
  const p = getPair(params.pair);
  const rows = pairRows(p);
  const written = pairAnalysis(p.slug);
  const long = written ?? pairTrends(p.slug);
  return new Response(JSON.stringify({
    pair: p.slug,
    url: `${SITE}/compare/${p.slug}/`,
    entities: [p.a, p.b].map((e) => ({ id: e.id, name: e.name, url: `${SITE}/country/${e.id}/`, api: `${SITE}/v1/entities/${e.id}.json` })),
    note: 'Each figure is the place\'s latest. different_years and different_sources mark rows where the two figures are not strictly comparable.',
    fields: rows.map((r) => ({
      field: r.key, label: r.field?.label ?? r.key,
      different_years: Boolean(r.diffYears), different_sources: Boolean(r.diffSources),
      [p.a.id]: r.a ? fact(p.a, r.a) : null,
      [p.b.id]: r.b ? fact(p.b, r.b) : null,
    })),
    // Same year and same publisher in every row.
    gdp_by_year: pairGdp(p).map((r) => ({ field: r.key, period: r.period, source_id: r.a.source_id, [p.a.id]: fact(p.a, r.a), [p.b.id]: fact(p.b, r.b) })),
    // Yearly World Bank series behind the written analysis or the "since 1990" section
    // (CC BY 4.0 series only; third-party ones are linked on the page).
    ...(long ? { long_run: {
      source_id: 'wb-wdi', retrieved_at: (written ? longRun() : trendData()).retrieved_at,
      cite: 'World Bank, World Development Indicators, via Diplomatica Factbook',
      series: long.series.filter((s) => s.license_id === 'cc-by-4.0').map((s) => ({ code: s.code, name: s.name, license: s.license_id, updated: s.updated, url: `https://data.worldbank.org/indicator/${s.code}`, [p.a.id]: s.values[p.a.iso3] ?? null, [p.b.id]: s.values[p.b.iso3] ?? null })),
    } } : {}),
  }));
}
