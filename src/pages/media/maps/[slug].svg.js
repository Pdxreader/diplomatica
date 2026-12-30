// World maps drawn from data/world-map.json: one per continent (/media/maps/countries-in-{continent}.svg)
// the capital cities, regions, ISO code, travel advisory, recent data changes and world time zone maps, the meeting planner example, the old CIA Factbook links and page check diagrams and the outdated citizenship rules chart. Locator maps in the same
// folder are static files in public/media/maps/.
import { continentIds, continentMapSvg, capitalsMapSvg, regionsMapSvg, codesMapSvg } from '../../../lib/page-images.js';
import { advisoryMapSvg, alertMapSvg } from '../../../lib/advisories.js';
import { timeMapSvg, plannerSvg } from '../../../lib/world-time.js';
import { ciaLinksSvg, ciaPageCheckSvg } from '../../../lib/cia-links-image.js';
import { auditSvg } from '../../../lib/factbook-audit.js';
import { changesMapSvg } from '../../../lib/changes.js';

const OTHER = { 'world-capital-cities': capitalsMapSvg, 'world-countries-by-region': regionsMapSvg, 'world-map-iso-country-codes': codesMapSvg, 'world-travel-advisory-levels': advisoryMapSvg, 'travel-advice-changes-last-30-days': alertMapSvg, 'world-time-zones-map': timeMapSvg, 'meeting-planner-new-york-london-tokyo': plannerSvg, 'country-data-changes-last-30-days': changesMapSvg, 'cia-world-factbook-outdated-citizenship-rules': auditSvg, 'old-cia-world-factbook-links-and-new-pages': ciaLinksSvg, 'library-guide-dead-cia-world-factbook-links': ciaPageCheckSvg };

export function getStaticPaths() {
  return [
    ...continentIds().map((c) => ({ params: { slug: `countries-in-${c}` }, props: { c } })),
    ...Object.keys(OTHER).map((slug) => ({ params: { slug }, props: { slug } })),
  ];
}
export const GET = ({ props }) => new Response(props.c ? continentMapSvg(props.c) : OTHER[props.slug](), { headers: { 'Content-Type': 'image/svg+xml' } });
