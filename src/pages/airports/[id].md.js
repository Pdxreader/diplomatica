// One place's airports as Markdown, for AI agents: counts by type, then every listed
// airport with its codes, city, type, scheduled flights and elevation.
import { airportPlaces, placeAirports, airportsAsOf, metres, AIRPORT_TYPES } from '../../lib/airports.js';
import { SITE, nameIn } from '../../lib/data.js';
import { airportAnalysisView, analysisMarkdown } from '../../i18n/analysis.js';
import { airportStrings } from '../../i18n/airports.js';

export function getStaticPaths() {
  return airportPlaces().map((p) => ({ params: { id: p.entity.id } }));
}

export function GET({ params }) {
  const A = airportStrings('en');
  const p = placeAirports(params.id);
  const e = p.entity;
  const place = nameIn(e);
  const Place = place.charAt(0).toUpperCase() + place.slice(1);
  const n = (x) => x.toLocaleString('en-US');
  const c = { ...Object.fromEntries(Object.entries(p.counts).map(([k, v]) => [k, n(v)])), total: n(p.total) };
  const lines = [
    `# Airports in ${place}`, '',
    `Source: OurAirports (public domain), retrieved ${airportsAsOf()}. Web page: ${SITE}/airports/${e.id}/ · JSON: ${SITE}/v1/airports/${e.id}.json`, '',
    `## ${A.qaHowManyH(place)}`, '', A.qaHowManyA(place, c, n(p.scheduled)), '',
    ...analysisMarkdown(airportAnalysisView(params.id), SITE),
    `## ${A.countsH}`, '', `- Airports with scheduled passenger flights: ${n(p.scheduled)}`, ...AIRPORT_TYPES.map((t) => `- ${A.type[t]}: ${n(p.counts[t])}`), '',
    `## ${A.listH}`, '', A.listNote, '',
    '| Airport | City | IATA | ICAO | Type | Scheduled flights | Longest runway | Elevation |', '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...p.airports.map((a) => `| ${a.name.replace(/\|/g, '/')} | ${a.city ?? ''} | ${a.iata ?? ''} | ${a.icao ?? ''} | ${A.type[a.type]} | ${a.scheduled ? 'Yes' : 'No'} | ${a.runway_ft ? `${n(a.runway_ft)} ft (${n(metres(a.runway_ft))} m)` : ''} | ${a.elevation_ft != null ? `${n(a.elevation_ft)} ft (${n(metres(a.elevation_ft))} m)` : ''} |`),
    '', A.source(airportsAsOf()), '',
    `Cite as: ${Place}: airports. OurAirports (public domain), via Diplomatica Factbook, ${SITE}/airports/${e.id}/ (retrieved ${airportsAsOf()}).`, '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
