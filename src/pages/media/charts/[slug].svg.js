// Long-run charts beside the written analysis: /media/charts/{page}-{measure}-{years}.svg.
import { analysisCharts, chartSvg } from '../../../lib/analysis.js';
import { trendCharts, trendSvg } from '../../../lib/pair-trends.js';

export function getStaticPaths() {
  return [...analysisCharts(), ...trendCharts()].map((c) => ({ params: { slug: c.img.path.match(/([^/]+)\.svg$/)[1] }, props: { slug: c.slug, kind: c.kind } }));
}
export const GET = ({ props }) => new Response(props.kind === 'trend' ? trendSvg(props.slug) : chartSvg(props), { headers: { 'Content-Type': 'image/svg+xml' } });
