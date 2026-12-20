// The planned bulk data license as Markdown, for AI agents and buyers' tools.
import { SITE } from '../lib/data.js';
import { CONTACT_EMAIL } from '../lib/seo.js';
import { bulkStrings } from '../i18n/bulk-license.js';
import { bulkPack, PLANS, NOT_CARRIED, BULK_PATH, BULK_SAMPLE_PATH } from '../lib/bulk-license.js';

export function GET() {
  const B = bulkStrings('en');
  const p = bulkPack();
  const n = (v) => v.toLocaleString('en-US');
  const x = { rows: n(p.rows), places: n(p.places), fields: n(p.fields), sources: n(p.sources.length), thirdParty: n(p.leftOut.thirdParty), wikidata: n(p.leftOut.wikidata), news: n(p.leftOut.news), notCarried: NOT_CARRIED.join(', ') };
  const plain = (html) => html.replaceAll('{email}', CONTACT_EMAIL).replace(/<[^>]+>/g, '');
  const usd = (v) => `$${n(v)}`;
  const lines = [
    `# ${B.title}`, '', B.lede, '', plain(B.status), '', `Page: ${SITE}${BULK_PATH} · Free sample (CSV): ${SITE}${BULK_SAMPLE_PATH}`, '',
    `## ${B.statsH}`, '', `- ${x.rows} ${B.stats.rows}`, `- ${x.places} ${B.stats.places}`, `- ${x.fields} ${B.stats.fields}`, `- ${x.sources} ${B.stats.sources}`, `- ${p.minYear}–${p.maxYear} ${B.stats.years}`, '', B.statsNote, '',
    `## ${B.whyH}`, '', B.whyP, '', ...B.why.map(([t, d]) => `- **${t}**: ${d}`), '',
    `## ${B.packH}`, '', B.packP, '', '| Source | Dataset | License | Facts |', '| --- | --- | --- | --- |',
    ...p.sources.map((s) => `| ${s.publisher} | ${s.dataset} | ${s.license} | ${n(s.rows)} |`), '',
    `## ${B.outH}`, '', ...B.out(x).map((t) => `- ${t}`), '',
    `## ${B.freeH}`, '', B.freeP, '',
    `## ${B.plansH}`, '', B.plansNote, '', ...PLANS.map((pl) => `- **${B.plans[pl.id][0]}** (${pl.from == null ? B.quote : `${usd(pl.from)} to ${usd(pl.to)} ${B.perYear}`}): ${B.plans[pl.id][1]}`), '',
    `## ${B.whoH}`, '', ...B.who.map((t) => `- ${t}`), '',
    `## ${B.contactH}`, '', plain(B.contact), '',
    `## ${B.faqH}`, '', ...B.qa(x).flatMap(([q, a]) => [`### ${q}`, '', a, '']),
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
