// The planned bulk data license as Markdown, for AI agents and buyers' tools.
import { SITE } from '../lib/data.js';
import { CONTACT_EMAIL } from '../lib/seo.js';
import { bulkStrings } from '../i18n/bulk-license.js';
import { bulkPack, bulkFiles, bulkAddons, PLANS, planPrice, PRICES_PUBLIC, NOT_CARRIED, BULK_PATH, BULK_SAMPLE_PATH, BULK_SCHEMA_PATH } from '../lib/bulk-license.js';

export function GET() {
  const B = bulkStrings('en');
  const p = bulkPack();
  const n = (v) => v.toLocaleString('en-US');
  const usd = (v) => `$${n(v)}`;
  const per = { once: B.oneTime, month: B.perMonth, year: B.perYear };
  const x = { starter: usd(planPrice('starter')), builder: usd(planPrice('builder')), rows: n(p.rows), places: n(p.places), fields: n(p.fields), sources: n(p.sources.length), thirdParty: n(p.leftOut.thirdParty), wikidata: n(p.leftOut.wikidata), news: n(p.leftOut.news), notCarried: NOT_CARRIED.join(', ') };
  const plain = (html) => html.replaceAll('{email}', CONTACT_EMAIL).replace(/<[^>]+>/g, '');
  const lines = [
    `# ${B.title}`, '', B.pitch, '', B.lede, '', plain(B.status), '', `Page: ${SITE}${BULK_PATH} · Free sample (CSV): ${SITE}${BULK_SAMPLE_PATH} · Free schema: ${SITE}${BULK_SCHEMA_PATH}`, '',
    `## ${B.statsH}`, '', `- ${x.rows} ${B.stats.rows}`, `- ${x.places} ${B.stats.places}`, `- ${x.fields} ${B.stats.fields}`, `- ${x.sources} ${B.stats.sources}`, `- ${p.minYear}–${p.maxYear} ${B.stats.years}`, '', B.statsNote, '',
    `## ${B.whyH}`, '', B.whyP, '', ...B.why.map(([t, d]) => `- **${t}**: ${d}`), '',
    `## ${B.filesH}`, '', B.filesP, '', '| File | Formats | What it is | Size |', '| --- | --- | --- | --- |',
    ...bulkFiles().map((f) => `| ${f.file} | ${f.formats.join(', ')} | **${B.files[f.id][0]}**: ${B.files[f.id][1]} | ${f.rows != null ? B.rowsN(n(f.rows)) : B.everyRelease} |`), '',
    `${B.schemaLink}: ${SITE}${BULK_SCHEMA_PATH}. ${B.schemaNote}`, '',
    `## ${B.flagsH}`, '', B.flagsP, '', ...B.flags.map(([t, d]) => `- **${t}**: ${d}`), '',
    `## ${B.addonsH}`, '', B.addonsP, '', ...bulkAddons().flatMap((g) => [`### ${B.addonGroups[g.group][0]}`, '', B.addonGroups[g.group][1], '', ...g.items.map((it) => `- **${B.addonItems[it.id][0]}** (${it.rows != null ? B.addonCount(n(it.rows)) : B.addonSoon}): ${B.addonItems[it.id][1]}`), '']), B.addonNote, '',
    `## ${B.packH}`, '', B.packP, '', '| Source | Dataset | License | Facts |', '| --- | --- | --- | --- |',
    ...p.sources.map((s) => `| ${s.publisher} | ${s.dataset} | ${s.license} | ${n(s.rows)} |`), '',
    `## ${B.outH}`, '', ...B.out(x).map((t) => `- ${t}`), '',
    `## ${B.freeH}`, '', B.freeP, '',
    `## ${B.plansH}`, '', B.plansNote, '', ...PLANS.map((pl) => `- **${B.plans[pl.id][0]}** (${pl.from == null ? B.quote : !PRICES_PUBLIC ? B.priceSoon : `${pl.from === pl.to ? usd(pl.from) : `${usd(pl.from)} to ${usd(pl.to)}`} ${per[pl.per]}`}): ${B.plans[pl.id][1]}${pl.path ? ` ${B.ctaApi}: ${SITE}${pl.path}` : ''}`), '',
    `## ${B.whoH}`, '', ...B.who.map((t) => `- ${t}`), '',
    `## ${B.contactH}`, '', plain(B.contact), '',
    `## ${B.faqH}`, '', ...B.qa(x).flatMap(([q, a]) => [`### ${q}`, '', a, '']),
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
