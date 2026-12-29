// The written analysis as a page shows it, in one language: hand-written text from
// ./analysis/{lang}.js with its {tokens} filled from cited data (src/lib/analysis.js),
// plus the chart, the "then and now" table and the source links. Shared by the pages,
// their Markdown copies and the tests.
import en from './analysis/en.js';
import es from './analysis/es.js';
import zh from './analysis/zh.js';
import ja from './analysis/ja.js';
import ko from './analysis/ko.js';
import ar from './analysis/ar.js';
import fr from './analysis/fr.js';
import pt from './analysis/pt.js';
import de from './analysis/de.js';
import enPlaces from './analysis/places/en.js';
import esPlaces from './analysis/places/es.js';
import zhPlaces from './analysis/places/zh.js';
import jaPlaces from './analysis/places/ja.js';
import koPlaces from './analysis/places/ko.js';
import arPlaces from './analysis/places/ar.js';
import frPlaces from './analysis/places/fr.js';
import ptPlaces from './analysis/places/pt.js';
import dePlaces from './analysis/places/de.js';
import { num, pct, usd, roughCount, period } from './format.js';
import { localeOf } from './locales.js';
import { placeName } from './names.js';
import { getLicenses, getSources, nameIn } from '../lib/data.js';
import { pairAnalysis, airportAnalysis, groupAnalysis, pairChart, groupChart, longRun, alsoUsed, placeAnalysis, placeChart, entityOf } from '../lib/analysis.js';

// Country pages and list guides have their words in ./analysis/places/.
const withPlaces = (t, p) => ({ ...t, ui: { ...t.ui, world: p.world, metric: { ...t.ui.metric, ...p.metric } }, countries: p.countries, guides: p.guides });
const TEXT = { en: withPlaces(en, enPlaces), es: withPlaces(es, esPlaces), zh: withPlaces(zh, zhPlaces), ja: withPlaces(ja, jaPlaces), ko: withPlaces(ko, koPlaces), ar: withPlaces(ar, arPlaces), fr: withPlaces(fr, frPlaces), pt: withPlaces(pt, ptPlaces), de: withPlaces(de, dePlaces) };
export const analysisText = (lang) => TEXT[lang];

// Same number of decimals in every figure, so 1.10 and 1.18 line up.
const fixed = (lang, n, d) => new Intl.NumberFormat(localeOf(lang).intl, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
const FORMAT = {
  pct: (lang, n) => pct(lang, n, 0),
  pct1: (lang, n) => pct(lang, n, 1),
  dec: (lang, n) => fixed(lang, n, 2),
  dec1: (lang, n) => fixed(lang, n, 1),
  times: (lang, n) => num(lang, n, 1),
  times0: (lang, n) => num(lang, n, 0),
  int: (lang, n) => num(lang, n, 0),
  km: (lang, n) => num(lang, n, 0),
  m: (lang, n) => num(lang, Math.round(n / 10) * 10, 0),
  usd: (lang, n) => usd(lang, Math.round(n / 100) * 100),
  money: usd,
  people: (lang, n) => roughCount(lang, n) || num(lang, Math.round(n / 1000) * 1000, 0),
};
export const formatFact = (lang, { n, kind }) => FORMAT[kind](lang, n);
const fill = (lang, text, facts) => text.replace(/\{(\w+)\}/g, (_, k) => {
  if (!facts[k]) throw new Error(`analysis: no fact for {${k}}`);
  return formatFact(lang, facts[k]);
});

const day = (lang, iso) => period(lang, iso.slice(0, 10));
// World Bank series used, grouped by licence, each linked to its indicator page.
const seriesByLicense = (series) => [...Map.groupBy(series, (s) => s.license_id)].map(([id, xs]) => ({
  license: getLicenses().get(id), series: xs.map((s) => ({ code: s.code, name: s.name, url: `https://data.worldbank.org/indicator/${s.code}` })),
}));

function view(kind, id, lang, a) {
  const T = TEXT[lang];
  const text = T[kind]?.[id];
  if (!a || !text) return null;
  const [heading, ...paragraphs] = text.map((s) => fill(lang, s, a.facts));
  return { id: 'analysis', label: T.ui.label, heading, paragraphs, also: alsoUsed(id), alsoLabel: T.ui.also, series: [] };
}

export function pairAnalysisView(slug, lang = 'en') {
  const a = pairAnalysis(slug), v = view('pairs', slug, lang, a);
  if (!v) return null;
  const { ui } = TEXT[lang];
  const names = [a.a, a.b].map((e) => (lang === 'en' ? e.name : placeName(e, lang)));
  const inline = [a.a, a.b].map((e) => (lang === 'en' ? nameIn(e) : placeName(e, lang)));
  const c = pairChart(slug), metric = ui.metric[c.metric];
  const caption = ui.chartCap(metric, ...names, c.from, c.to);
  return {
    ...v, names,
    chart: { ...c, alt: ui.chartAlt(metric, ...inline, c.from, c.to), caption, name: caption },
    tableH: ui.tableH,
    rows: a.rows.map((r) => ({ label: ui.metric[r.s], years: [r.y0, r.y1], cells: r.cells.map((xs) => xs.map((n) => formatFact(lang, { n, kind: r.kind }))) })),
    note: a.series.some((s) => ['g', 'm', 'w'].includes(s.key)) ? ui.note : '', source: ui.source(day(lang, longRun().retrieved_at)), series: seriesByLicense(a.series),
  };
}

export function airportAnalysisView(id, lang = 'en') {
  const v = view('airports', id, lang, airportAnalysis(id));
  const { ui } = TEXT[lang];
  return v && { ...v, note: ui.airNote, source: ui.airSource(day(lang, getSources().get('ourairports').last_checked)) };
}

// kind: 'countries' (a country page, by entity id) or 'guides' (a list guide, by its key).
export function placeAnalysisView(kind, id, lang = 'en') {
  const a = placeAnalysis(kind, id), v = view(kind, id, lang, a);
  if (!v) return null;
  const { ui } = TEXT[lang];
  const names = a.chart.slice(1, 3).map((iso) => { const e = entityOf(iso); return !e ? ui.world : lang === 'en' ? nameIn(e) : placeName(e, lang); });
  const c = placeChart(kind, id), caption = ui.chartCap(ui.metric[c.metric], ...names, c.from, c.to);
  return {
    ...v, also: a.also,
    chart: { ...c, alt: ui.chartAlt(ui.metric[c.metric], ...names, c.from, c.to), caption, name: caption },
    // The largest-economies text mixes market and price-adjusted GDP and says which is which.
    note: a.series.some((s) => ['g', 'm', 'w', 'h'].includes(s.key)) && !a.series.some((s) => s.key === 'n') ? ui.note : '', source: ui.source(day(lang, longRun().retrieved_at)), series: seriesByLicense(a.series),
  };
}

// English only, like the rest of /groups/.
export function groupAnalysisView(slug) {
  const a = groupAnalysis(slug), v = view('groups', slug, 'en', a);
  if (!v) return null;
  const ends = a.lines.map((l) => `${l.name}: ${pct('en', l.pts[0][1], 0)} in ${l.pts[0][0]}, ${pct('en', l.pts.at(-1)[1], 0)} in ${l.pts.at(-1)[0]}`).join('. ');
  return {
    ...v,
    chart: { ...groupChart(slug), alt: `Line chart. ${a.chartTitle}. ${ends}.`, caption: a.chartTitle, name: a.chartTitle },
    note: "Shares use today's members for every year. PPP means GDP adjusted for what money buys in each country, in 2021 international dollars; market figures use exchange rates.",
    source: en.ui.source(day('en', longRun().retrieved_at)), series: seriesByLicense(a.series),
  };
}

// The same section as Markdown lines, for the .md copies.
export function analysisMarkdown(v, site) {
  if (!v) return [];
  const T = v.rows ? [`### ${v.tableH}`, '', `| | ${v.names[0]}, first year | ${v.names[0]}, latest year | ${v.names[1]}, first year | ${v.names[1]}, latest year |`, '| --- | --- | --- | --- | --- |',
    ...v.rows.map((r) => `| ${r.label} (${r.years.join(', ')}) | ${r.cells.flat().join(' | ')} |`), ''] : [];
  return [
    `## ${v.heading}`, '', ...v.paragraphs.flatMap((p) => [p, '']),
    ...(v.chart ? [`![${v.chart.alt}](${site}${v.chart.path})`, ''] : []), ...T,
    ...(v.note ? [v.note, ''] : []), v.source,
    ...v.series.map((g) => `- ${g.license.name}: ${g.series.map((s) => `[${s.code}](${s.url})`).join(', ')}`),
    ...(v.also.length ? [`- ${v.alsoLabel} ${v.also.map((s) => `[${s.name}](${s.url})`).join(', ')}`] : []), '',
  ];
}
