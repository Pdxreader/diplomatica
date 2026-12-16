// Crops and food trade by country as Markdown, for AI agents (USDA FAS PSD, CC BY 4.0).
import { crops, foodYear, foodAsOf } from '../lib/food.js';
import { SITE } from '../lib/data.js';
import { foodStrings, amount, share } from '../i18n/food.js';

export function GET() {
  const F = foodStrings('en');
  const year = foodYear(), asOf = foodAsOf();
  const top = (t) => (t.rows[0] ? `${t.rows[0].entity.id === 'european-union' ? 'European Union' : t.rows[0].entity.name} (${share('en', t.rows[0].share) ?? ''})` : '');
  const lines = [
    `# Crops and food trade by country (${year})`, '',
    `Source: USDA Foreign Agricultural Service, PSD database (CC BY 4.0), marketing year ${year}, retrieved ${asOf}. Web page: ${SITE}/food/ · JSON: ${SITE}/v1/food.json`, '',
    '| Crop | World production | Biggest producer | Biggest exporter | Biggest importer | Page |', '| --- | --- | --- | --- | --- | --- |',
    ...crops().map((c) => `| ${F.crop[c.id]} | ${c.tables.production.world ? amount('en', c.tables.production.world) : ''} | ${top(c.tables.production)} | ${top(c.tables.exports)} | ${top(c.tables.imports)} | ${SITE}/food/${c.slug}.md |`),
    '', F.euNote, '', F.yearNote(year), '', F.source(asOf, year), '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
