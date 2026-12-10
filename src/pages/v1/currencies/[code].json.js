// GET /v1/currencies/{code}.json: one currency with its daily (or weekly) history
// against the US dollar for the past year and yearly average official rates.
import { getCurrencies, getCurrency } from '../../../lib/finance.js';
import { currencyJson } from '../currencies.json.js';

export function getStaticPaths() {
  return getCurrencies().map((c) => ({ params: { code: c.slug } }));
}
export function GET({ params }) {
  const c = getCurrency(params.code);
  const pts = c.series?.pts ?? [];
  const cut = pts.length ? new Date(Date.parse(pts.at(-1)[0]) - 366 * 864e5).toISOString().slice(0, 10) : '';
  const body = { ...currencyJson(c, { full: true }), history_per_usd: pts.filter(([d]) => d >= cut).map(([d, v]) => [d, Number(v.toPrecision(7))]) };
  return new Response(JSON.stringify(body, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
