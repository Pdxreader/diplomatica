// GET /v1/currencies.json: every currency, the places that use it and its latest
// central bank rate against the US dollar and the euro, with source and license.
import { SITE } from '../../lib/data.js';
import { getCurrencies, sourceInfo } from '../../lib/finance.js';

export function currencyJson(c, { full = false } = {}) {
  const s = c.series ? sourceInfo(c.series.source_id) : null;
  return {
    code: c.code, name: c.name, symbol: c.symbol, minor_units: c.minor_units,
    issuer: c.issuer_name ?? (c.issuer ? c.issuer.name : null),
    places: c.places.map((p) => ({ id: p.id, name: p.name, url: `${SITE}/country/${p.id}/` })),
    rate: c.per_usd ? {
      per_usd: c.per_usd, per_eur: c.per_eur, usd_value: c.usd_value, date: c.date, frequency: c.series.freq,
      source: { id: s.id, publisher: s.publisher, dataset: s.dataset + (c.series.table ? ` (table ${c.series.table})` : ''), url: s.url },
      license: { id: s.license_id, name: s.license, url: s.license_url },
      method: c.code === 'EUR' && c.series.source_id === 'ecb-eurofxref' ? 'reported' : 'derived',
      note: 'Central bank reference (mid-market) rate. Rates against the US dollar are cross rates calculated by Diplomatica from the published rates.',
    } : null,
    change_pct_vs_usd: c.change ? { d7: round(c.change.d7), d30: round(c.change.d30), y1: round(c.change.y1), y5: round(c.change.y5) } : null,
    ...(full ? { annual_average_per_usd: c.annual.map((o) => ({ year: o.period, value: o.value_num, source_id: o.source_id, license_id: o.license_id, url: o.url ?? null })) } : {}),
    url: `${SITE}/currencies/${c.slug}/`, api: `${SITE}/v1/currencies/${c.slug}.json`, markdown: `${SITE}/currencies/${c.slug}.md`,
    cite: `Diplomatica Factbook, "${c.name} (${c.code})", ${SITE}/currencies/${c.slug}/${c.per_usd ? ` (rate: ${s.publisher}, ${c.date})` : ''}`,
  };
}
const round = (n) => (n == null ? null : Math.round(n * 100) / 100);

export function GET() {
  const body = { about: 'World currencies and central bank exchange rates. Sources: ECB euro reference rates (free reuse with source cited) and Narodowy Bank Polski average rates (nbp.pl, re-use of public sector information). Places from the CIA World Factbook (public domain).', currencies: getCurrencies().map((c) => currencyJson(c)) };
  return new Response(JSON.stringify(body, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
