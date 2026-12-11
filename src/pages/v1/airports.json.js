// Airports by country and territory (OurAirports, public domain): counts by type and
// airports with scheduled passenger flights. One place's airport list: /v1/airports/{id}.json.
import { airportPlaces, airportsAsOf } from '../../lib/airports.js';
import { SITE } from '../../lib/data.js';

export function GET() {
  const data = airportPlaces().map((p) => ({
    entity_id: p.entity.id, name: p.entity.name, url: `${SITE}/airports/${p.entity.id}/`, api: `${SITE}/v1/airports/${p.entity.id}.json`,
    scheduled_service: p.scheduled, total_open: p.total, by_type: p.counts,
    main_airports: p.main.map((a) => ({ name: a.name, iata: a.iata, icao: a.icao, city: a.city })),
  }));
  return new Response(JSON.stringify({
    about: 'Open airports, heliports and seaplane bases by country or territory, and how many have scheduled passenger flights. Closed airports are left out.',
    source: { id: 'ourairports', publisher: 'OurAirports', url: 'https://ourairports.com/data/', license_id: 'public-domain-dedication', license: 'Public domain (released by OurAirports)' },
    retrieved_at: airportsAsOf(),
    cite: `OurAirports (public domain), via Diplomatica Factbook, ${SITE}/airports/ (retrieved ${airportsAsOf()}).`,
    count: data.length,
    data,
  }));
}
