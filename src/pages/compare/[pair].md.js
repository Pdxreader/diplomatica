// One country vs country page as Markdown, for AI agents: the quick answers, then every
// figure side by side with its year and source, and the sources and licenses used.
import { getPairs, getPair } from '../../lib/versus.js';
import { pairView } from '../../components/versus/view.js';
import { pairAnalysisView, analysisMarkdown } from '../../i18n/analysis.js';
import { pairTrendsView } from '../../i18n/pair-trends.js';
import { SITE } from '../../lib/data.js';

export function getStaticPaths() {
  return getPairs().map((p) => ({ params: { pair: p.slug } }));
}

const cell = (c) => (c ? `${c.text}${c.period ? ` (${c.period})` : ''}, ${c.source}`.replace(/\|/g, '/') : '—');

export function GET({ params }) {
  const v = pairView(getPair(params.pair), 'en');
  const { V, A, B } = v;
  const flags = (r) => [r.diffYears && V.flagYears, r.diffSources && V.flagSources].filter(Boolean);
  const lines = [
    `# ${A} vs ${B}`, '',
    `Web page: ${SITE}/compare/${params.pair}/ · JSON: ${SITE}/v1/compare/${params.pair}.json · Retrieved up to ${v.modified}`, '',
    V.lede(A, B, v.rows.length), '',
    ...v.headlines.flatMap((h) => [`## ${h.q}`, '', h.a, '']),
    ...analysisMarkdown(pairAnalysisView(params.pair) ?? pairTrendsView(params.pair), SITE),
    ...(v.gdp ? [`## ${v.gdp.h}`, '', v.gdp.note, '', `| ${V.gdp.thMeasure} | ${V.gdp.thYear} | ${A} | ${B} | ${V.gdp.thSource} |`, '| --- | --- | --- | --- | --- |',
      ...v.gdp.rows.map((r) => `| ${r.label} | ${r.year} | ${r.cells[0]} | ${r.cells[1]} | ${r.source} |`), ''] : []),
    `## ${V.tableH}`, '', V.mixNote, '',
    `| ${V.thField} | ${A} | ${B} | Note |`, '| --- | --- | --- | --- |',
    ...v.rows.map((r) => `| ${r.label} | ${cell(r.cells[0])} | ${cell(r.cells[1])} | ${flags(r).join(', ')} |`), '',
    `## ${V.sourcesH}`, '',
    ...v.sources.map((s) => `- ${s.name}${s.url ? ` (${s.url})` : ''}${s.licenses.length ? `. License: ${s.licenses.map((l) => l.name).join(', ')}` : ''}`), '',
    `Cite as: ${A} vs ${B}: country figures compared. Diplomatica Factbook, ${SITE}/compare/${params.pair}/ (retrieved ${v.modified}). Each figure keeps its own source and license, listed above.`, '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
