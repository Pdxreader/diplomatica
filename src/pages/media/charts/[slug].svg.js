// Long-run charts beside the written analysis: /media/charts/{page}-{measure}-{years}.svg.
import { analysisCharts, chartSvg } from '../../../lib/analysis.js';

export function getStaticPaths() {
  return analysisCharts().map((c) => ({ params: { slug: c.img.path.match(/([^/]+)\.svg$/)[1] }, props: { slug: c.slug, kind: c.kind } }));
}
export const GET = ({ props }) => new Response(chartSvg(props), { headers: { 'Content-Type': 'image/svg+xml' } });
