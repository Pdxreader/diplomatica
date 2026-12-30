// The audit of the final CIA World Factbook as Markdown (English), the same text, counts
// and list as /cia-world-factbook-errors/. CC BY 4.0.
import { SITE } from '../lib/data.js';
import { guideStrings } from '../i18n/guides.js';
import { AUDIT_PATH, AUDIT_CSV, AUDIT_JSON, AUDIT_GROUPS, auditFindings, auditNumbers, auditCite, correctText, bodyOf, pastNext, seatSums, debtYears } from '../lib/factbook-audit.js';

const plain = (s) => s.replace(/<a href="([^"]+)">([^<]+)<\/a>/g, (_, h, t) => `[${t}](${h.startsWith('/') ? SITE + h : h})`).replace(/<\/?strong>/g, '**');
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`), ''];

export function GET() {
  const E = guideStrings('en').errors, x = auditNumbers('en');
  const line = (f) => `${E.lines[f.line]}${bodyOf(f.field) ? ` (${E.bodies[bodyOf(f.field)]})` : ''}`;
  const out = [
    '# Errors in the Final CIA World Factbook: An Audit', '', E.lede(x), '',
    `Web page: ${SITE}${AUDIT_PATH} · CSV: ${SITE}${AUDIT_CSV} · JSON: ${SITE}${AUDIT_JSON} · Licence: CC BY 4.0`, '',
    ...E.qa.flatMap(([q, a]) => [`**${q}** ${a(x)}`, '']),
    `## ${E.citizenshipH}`, '', ...E.citizenship(x).flatMap((p) => [p, '']),
    `## ${E.electionsH}`, '', ...E.elections(x).flatMap((p) => [p, '']), ...E.electionKinds.map((k) => `- ${plain(k)}`), '',
    `## ${E.nextH}`, '', E.next(x), '', ...table([E.thPlace, E.thBody, E.thNext], pastNext().map((r) => [r.entity.name, E.bodies[bodyOf(r.field)], r.said])),
    `## ${E.seatsH}`, '', E.seats(x), '', ...table([E.thPlace, E.thBody, E.thSeats, E.thSum], seatSums().map((r) => [r.entity.name, E.bodies[bodyOf(r.field)], r.size, r.sum])),
    `## ${E.debtH}`, '', E.debt(x), '', ...table([E.thYear, E.thPlaces], debtYears().years.map((y) => [y.year, y.n])),
    `## ${E.goodH}`, '', E.good(x), '',
    `## ${E.listH(x)}`, '', E.listIntro, '',
    ...AUDIT_GROUPS.flatMap((g) => [`### ${E.groups[g]}`, '', ...table([E.thPlace, E.thLine, E.thSaid, E.thCorrect, E.thSince, E.thSource],
      auditFindings().filter((f) => f.group === g).map((f) => [`[${f.entity.name}](${SITE}/country/${f.place}/#${f.field})`, line(f), `“${f.said}”`, correctText('en', f.correct), f.since, `[${f.source}](${f.url})`]))]),
    `## ${E.methodH}`, '', ...E.method(x).map((m) => `- ${plain(m)}`), '',
    `## ${E.downloadH}`, '', plain(E.download), '', `${E.citeH}: ${auditCite()}`, '',
  ];
  return new Response(out.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
