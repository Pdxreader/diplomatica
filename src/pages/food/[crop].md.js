// One crop or meat by country as Markdown, for AI agents: quick answers and the full
// rankings of producers, users, exporters and importers (USDA FAS PSD, CC BY 4.0).
import { COMMODITIES, cropSlug, crop, foodYear, foodAsOf } from '../../lib/food.js';
import { SITE, nameIn } from '../../lib/data.js';
import { foodStrings, amount, share } from '../../i18n/food.js';

export function getStaticPaths() {
  return COMMODITIES.map((c) => ({ params: { crop: cropSlug(c.id) }, props: { cid: c.id } }));
}

export function GET({ props }) {
  const F = foodStrings('en');
  const c = crop(props.cid), year = foodYear(), asOf = foodAsOf();
  const C = F.crop[c.id], cl = F.cropLower[c.id];
  const nm = (e) => (e.id === 'european-union' ? F.euLabel : nameIn(e));
  const n = (x) => x.toLocaleString('en-US');
  const MEAS = ['production', 'exports', 'imports', 'consumption'];
  const lines = [
    `# ${C} by country: production, exports and imports (${year})`, '',
    `Source: USDA Foreign Agricultural Service, PSD database (CC BY 4.0), marketing year ${year}, retrieved ${asOf}. Web page: ${SITE}/food/${c.slug}/ · JSON: ${SITE}/v1/food/${c.slug}.json`, '',
  ];
  if (c.tables.production.world) lines.push(F.cropLede(cl, year, amount('en', c.tables.production.world), c.places), '');
  for (const m of MEAS) {
    const rows = c.tables[m].rows;
    if (!rows.length) continue;
    lines.push(`## ${F.qaH[m](cl)}`, '', F.qaA[m](nm(rows[0].entity), cl, year, amount('en', rows[0].value), share('en', rows[0].share), rows.slice(1, 4).map((r) => `${nm(r.entity)} (${amount('en', r.value)})`).join(', ')), '');
  }
  for (const m of MEAS) {
    const rows = c.tables[m].rows;
    if (!rows.length) continue;
    lines.push(`## ${F.tableH[m](cl)} (${year})`, '', '| Rank | Country or territory | Tonnes | Share of world |', '| --- | --- | --- | --- |',
      ...rows.map((r) => `| ${r.rank} | ${r.entity.id === 'european-union' ? F.euLabel : r.entity.name} | ${n(r.value)} | ${r.share == null ? '' : `${r.share.toFixed(1)}%`} |`), '');
  }
  lines.push(F.euNote, '', F.yearNote(year), '', F.source(asOf, year), '',
    `Cite as: ${C} production, use, imports and exports by country, ${year}. USDA Foreign Agricultural Service, PSD database (CC BY 4.0), via Diplomatica Factbook, ${SITE}/food/${c.slug}/ (retrieved ${asOf}).`, '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
