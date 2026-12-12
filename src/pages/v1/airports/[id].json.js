// One place's airports (OurAirports, public domain): large and medium airports and any
// smaller airport with scheduled passenger flights, with codes, coordinates and elevation.
import { airportPlaces, placeAirports, airportsAsOf } from '../../../lib/airports.js';
import { SITE } from '../../../lib/data.js';

export function getStaticPaths() {
  return airportPlaces().map((p) => ({ params: { id: p.entity.id } }));
}

export function GET({ params }) {
  const p = placeAirports(params.id);
  return new Response(JSON.stringify({
    entity_id: p.entity.id, name: p.entity.name, url: `${SITE}/airports/${p.entity.id}/`,
    source: { id: 'ourairports', publisher: 'OurAirports', url: 'https://ourairports.com/data/', license_id: 'public-domain-dedication', license: 'Public domain (released by OurAirports)' },
    retrieved_at: airportsAsOf(),
    cite: `${p.entity.name}: airports. OurAirports (public domain), via Diplomatica Factbook, ${SITE}/airports/${p.entity.id}/ (retrieved ${airportsAsOf()}).`,
    scheduled_service: p.scheduled, total_open: p.total, by_type: p.counts,
    note: 'Lists large and medium airports and any smaller airport, heliport or seaplane base with scheduled passenger flights. Types are assigned by OurAirports editors.',
    airports: p.airports.map(({ anchor, ...a }) => ({ ...a, url: `${SITE}/airports/${p.entity.id}/#${anchor}` })),
  }));
}
