// Press and Updates as Markdown, for AI agents and journalists: every monthly update with
// its figures, period and source (src/lib/press.js). Text and figures CC BY 4.0.
import { SITE } from '../lib/data.js';
import { CONTACT_EMAIL, FOUNDER } from '../lib/seo.js';
import { pressStrings } from '../i18n/press.js';
import { PRESS_UPDATES, PRESS_SOURCES, pressImagePath } from '../lib/press.js';

const abs = (u) => (u.startsWith('http') ? u : `${SITE}${u}`);
const fmt = (n) => n.toLocaleString('en-US');

export function GET() {
  const P = pressStrings('en');
  const lines = [
    '# Diplomatica: press and monthly updates', '',
    P.lede, '',
    `Web page: ${SITE}/press/ · Press kit: ${SITE}/brand/ · Press questions: ${CONTACT_EMAIL} · X: https://x.com/DiplomaticaIO`, '',
    P.founder(FOUNDER.name), '',
  ];
  for (const u of PRESS_UPDATES) {
    const T = P.updates[u.id];
    const n = Object.fromEntries(u.stats.map((s) => [s.key, s.about ? P.about(fmt(s.value)) : fmt(s.value)]));
    lines.push(`## ${T.title}`, '', `Published ${u.published}. ${T.note}`, '', T.summary(n), '', T.ai(n), '',
      `### ${P.statsH}`, '', '| Measure | Figure | Period | Source |', '| --- | --- | --- | --- |',
      ...u.stats.map((s) => `| ${P.stats[s.key]} | ${s.about ? 'about ' : ''}${fmt(s.value)}${s.extra ? ` (${P.fromBots(s.extra)})` : ''} | ${s.asOf ? `as of ${s.asOf}` : `${s.from} to ${s.to}`} | ${PRESS_SOURCES[s.source].name} |`), '',
      `### ${P.assistantsH} (${u.period.from} to ${u.period.to}, ${PRESS_SOURCES.crawl.name})`, '', ...u.assistants.map(([b, v]) => `- ${b}: ${fmt(v)}`), '',
      `### ${P.crawlersH} (${u.period.from} to ${u.period.to}, ${PRESS_SOURCES.crawl.name})`, '', ...u.crawlers.map(([b, v]) => `- ${b}: ${fmt(v)}`), '',
      `### ${P.shippedH}`, '', ...u.shipped.map((s) => `- ${s.date}: ${T.shipped[s.key]} (${abs(s.path)})`), '',
      `### ${P.listingsH}`, '', ...u.listings.map(([name, href]) => `- ${name}: ${href}`), '',
      `Image: ${SITE}${pressImagePath(u)} · Animated GIF: ${SITE}${u.gif.path}`, '');
  }
  lines.push(P.license, '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
