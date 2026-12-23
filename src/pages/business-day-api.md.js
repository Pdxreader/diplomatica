// The business-day API docs as Markdown, for AI agents and developers.
import { getCalendars, getSubdivisionFiles } from '../lib/calendars.js';
import { SITE } from '../lib/data.js';
import { workdayStrings } from '../i18n/workdays.js';

export function GET() {
  const W = workdayStrings('en');
  const cals = [...getCalendars().values()];
  const subs = [...getSubdivisionFiles().values()];
  const official = cals.flatMap((c) => c.years.filter((y) => y.status !== 'predicted').map((y) => ({ c, y })));
  const lines = [
    '# Business-day API', '', W.lede(cals.length), '',
    `Docs: ${SITE}/business-day-api/ · Calendars: ${SITE}/v1/calendars/{country}.json · Status: ${SITE}/v1/calendars/status.json`, '',
    `## ${W.endpointsH}`, '',
    `- GET ${SITE}/v1/workdays/{country}/check?date=2027-01-31: ${W.ep.check}`,
    `- GET ${SITE}/v1/workdays/{country}/next?date=2027-02-05: ${W.ep.next}`,
    `- GET ${SITE}/v1/workdays/{country}/previous?date=2027-02-15: ${W.ep.previous}`,
    `- GET ${SITE}/v1/workdays/{country}/add?date=2027-09-30&days=3: ${W.ep.add}`,
    `- GET ${SITE}/v1/workdays/{country}/between?start=2027-01-01&end=2027-12-31: ${W.ep.between}`,
    `- POST ${SITE}/v1/workdays/batch with {"requests":[{"country":"china","op":"check","date":"2027-01-31"}]}: ${W.ep.batch}`,
    `- GET ${SITE}/v1/workdays/{country}/calendar?year=2027: ${W.ep.calendar}`,
    `- ${SITE}/v1/calendars/{country}.json: ${W.ep.calendar}`,
    `- ${SITE}/v1/calendars/{country}/subdivisions.json: ${W.ep.regions}`, '',
    `## ${W.regionalH}`, '', W.regionalText(subs.reduce((a, f) => a + f.subdivisions.length, 0), subs.length), '',
    `Examples: ${SITE}/v1/workdays/US-CA/check?date=2027-03-31 · ${SITE}/v1/workdays/canada/between?start=2027-01-01&end=2027-12-31&region=QC`, '',
    `Countries with regional calendars: ${subs.map((f) => `${f.entity_id} (${f.subdivisions.length})`).join(', ')}`, '',
    `## ${W.paramsH}`, '', ...Object.entries(W.params).map(([k, v]) => `- ${k}: ${v}`), '',
    `## ${W.kindsH}`, '', W.kindsIntro, '', ...Object.entries(W.kinds).map(([k, v]) => `- ${k}: ${v}`), '',
    `## ${W.statusH}`, '', W.statusIntro(cals.length), '', ...Object.entries(W.statuses).map(([k, v]) => `- ${k}: ${v}`), '',
    `## ${W.officialH}`, '', '| Place | Year | Status | Working days | Notice |', '| --- | --- | --- | --- | --- |',
    ...official.map(({ c, y }) => `| ${c.entity.name} | ${y.year} | ${y.status} | ${y.working_days} | ${[y.notice?.publisher, y.notice?.number ?? y.notice?.title].filter(Boolean).join(', ')} ${y.notice?.url ?? ''} |`), '', W.nextNotice, '',
    `## ${W.mcpH}`, '', W.mcpText, `MCP server: ${SITE}/mcp`, '',
    `## ${W.sourcesH}`, '', W.sourcesText, '', `## ${W.limitsH}`, '', W.limitsText, '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
