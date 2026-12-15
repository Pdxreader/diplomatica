// The travel advisories table as Markdown, for AI agents: every place's level from each
// government on the shared 1-4 scale, the median, and the latest changes.
import { advisoryPlaces, advisoryChanges, activeIssuers, issuerSource, advisoriesAsOf, historySince, LEVEL_TEXT } from '../lib/advisories.js';
import { SITE, getEntity } from '../lib/data.js';
import { advisoryStrings } from '../i18n/advisories.js';

export function GET() {
  const A = advisoryStrings('en');
  const issuers = activeIssuers();
  const rows = [...advisoryPlaces()].sort((a, b) => a.entity.name.localeCompare(b.entity.name));
  const cell = (s) => (s ? `${s.level_norm}${s.regional ? '*' : ''}` : '—');
  const lines = [
    '# Travel advisories by country', '',
    `${A.lede(rows.length, issuers.map((i) => i.country).join(', '))}`, '',
    `Checked ${advisoriesAsOf()}; history since ${historySince()}. Web page: ${SITE}/travel-advisories/ · JSON: ${SITE}/v1/advisories.json · Changes: ${SITE}/v1/advisories/changes.json`, '',
    '## Shared scale', '', ...[1, 2, 3, 4].map((n) => `- ${n}: ${LEVEL_TEXT[n]}`), '', ...issuers.map((i) => `- ${i.country}: ${A.scales[i.id]}`), '', A.scaleNote, '',
    '## Advice for every country', '',
    `| Country or territory | Median | ${issuers.map((i) => i.country).join(' | ')} |`, `| --- | --- | ${issuers.map(() => '---').join(' | ')} |`,
    ...rows.map((p) => `| ${p.entity.name} | ${p.consensus ? p.consensus.median : '—'} | ${issuers.map((i) => cell(p.latest.get(i.id))).join(' | ')} |`),
    '', '## Latest changes', '',
    ...advisoryChanges().slice(0, 30).map((c) => `- ${c.date}: ${getEntity(c.entity_id)?.name}, ${A.govs[c.issuer]}: level ${c.before.level_norm} to ${c.after.level_norm} (${c.after.level_text ?? ''}) ${c.url ?? ''}`),
    '', '## Sources and licences', '',
    ...issuers.map(issuerSource).map((s) => `- ${s.government}: ${s.publisher}, ${s.dataset}, ${s.url} (${s.license?.name})`),
    '', A.disclaimer, '',
    `Cite as: Travel advisories compared across governments. Diplomatica Factbook, ${SITE}/travel-advisories/ (retrieved ${advisoriesAsOf()}).`, '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
