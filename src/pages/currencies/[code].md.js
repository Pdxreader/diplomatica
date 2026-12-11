// Each currency as Markdown, for AI agents and LLM tools that prefer text to HTML
// (the same facts as /currencies/{code}/, each with its source, license and date).
import { getCurrencies, getCurrency, longDate, fmtRate, fmtPct, sourceInfo, FIN } from '../../lib/finance.js';
import { SITE, getSources, getLicenses } from '../../lib/data.js';

export function getStaticPaths() {
  return getCurrencies().map((c) => ({ params: { code: c.slug } }));
}

export function GET({ params }) {
  const c = getCurrency(params.code);
  const isUsd = c.code === 'USD';
  const s = c.series ? sourceInfo(c.series.source_id) : null;
  const srcs = getSources(), lic = getLicenses();
  const url = `${SITE}/currencies/${c.slug}/`;
  const where = c.places.map((p) => `- [${p.name}](${SITE}/country/${p.id}/)`).join('\n');
  const lines = [
    `# ${c.name} (${c.code})`, '',
    `> The ${c.name} (${c.code}${c.symbol !== c.code ? `, symbol ${c.symbol}` : ''}) is the currency of ${c.places.length === 1 ? c.places[0].name : `${c.places.length} countries and territories`}.${c.issuer_name ? ` It is issued by the ${c.issuer_name}.` : ''}`, '',
    `Web page: ${url}  `, `JSON: ${SITE}/v1/currencies/${c.slug}.json  `,
    `Cite as: Diplomatica Factbook, "${c.name} (${c.code})", ${url}${c.per_usd ? ` (rate: ${s.publisher}, ${c.date})` : ''}`, '',
  ];
  if (c.per_usd && !isUsd) {
    lines.push('## Latest rate', '',
      `- 1 US dollar = ${fmtRate(c.per_usd)} ${c.code}`,
      `- 1 ${c.code} = ${fmtRate(c.usd_value)} US dollars`,
      ...(c.per_eur && c.code !== 'EUR' ? [`- 1 euro = ${fmtRate(c.per_eur)} ${c.code}`] : []),
      ...(c.change ? [`- Change in value against the US dollar: ${[['30 days', c.change.d30], ['1 year', c.change.y1], ['5 years', c.change.y5]].filter(([, v]) => v != null).map(([k, v]) => `${k} ${fmtPct(v)}`).join(', ')}`] : []),
      '', `As of ${longDate(c.date)} (${c.series.freq}). Source: ${s.publisher}, ${s.dataset} (${s.url}). License: ${s.license} (${s.license_url}). ${FIN.derivedNote} ${FIN.midNote}`, '');
  } else if (isUsd && c.per_eur) {
    lines.push('## Latest rate', '', `- 1 US dollar = ${fmtRate(c.per_eur)} euros`, '', `As of ${longDate(c.date)}. Source: ${s.publisher}, ${s.dataset} (${s.url}). License: ${s.license} (${s.license_url}).`, '');
  }
  lines.push(`## Where the ${c.name} is used`, '', where, '');
  if (c.annual.length) {
    lines.push('## Yearly average official rate (per US dollar)', '', '| Year | Per US dollar | Source | License |', '|---|---|---|---|',
      ...[...c.annual].reverse().map((o) => `| ${o.period} | ${fmtRate(o.value_num)} | ${srcs.get(o.source_id)?.short_name ?? srcs.get(o.source_id)?.publisher ?? o.source_id} | ${lic.get(o.license_id)?.name ?? o.license_id} |`), '');
  }
  lines.push('---', '', `Places that use each currency: CIA World Factbook, final edition (public domain), updated for later changes. Names and symbols: Unicode CLDR. Not financial advice. Page by Diplomatica (${SITE}/), text CC BY 4.0.`, '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
