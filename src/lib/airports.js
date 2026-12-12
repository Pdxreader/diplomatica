// Airports by country, from datasets/ourairports (OurAirports, public domain):
// counts per place and the list of large, medium and scheduled-service airports
// behind /airports/ and /airports/{id}/ (in every language) and /v1/airports*.
import fs from 'node:fs';
import path from 'node:path';
import { getEntities, getEntity, currentValue } from './data.js';

let cache;
const load = () => (cache ??= JSON.parse(fs.readFileSync(path.join(process.cwd(), 'datasets/ourairports/airports.json'), 'utf8')));

export const AIRPORT_TYPES = ['large', 'medium', 'small', 'seaplane', 'heliport'];
export const airportsAsOf = () => load().retrieved_at;
export const airportsLicense = () => load().license_id;

// Places with at least one open airport, heliport or seaplane base, in entity order.
export function airportPlaces() {
  const p = load().places;
  return getEntities().filter((e) => p[e.id]).map((e) => placeAirports(e.id));
}

export function placeAirports(id) {
  const p = load().places[id];
  if (!p) return null;
  const c = p.counts;
  const counts = { large: c.large_airport, medium: c.medium_airport, small: c.small_airport, heliport: c.heliport, seaplane: c.seaplane_base };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const airports = p.airports.map((a) => ({ ...a, anchor: (a.iata ?? a.ident).toLowerCase() }));
  // The main airports: large ones with scheduled flights; if none, medium ones with scheduled flights.
  const largeSched = airports.filter((a) => a.type === 'large' && a.scheduled);
  const main = largeSched.length ? largeSched : airports.filter((a) => a.type === 'medium' && a.scheduled && a.iata);
  return {
    entity: getEntity(id), counts, total, scheduled: p.scheduled, airports, main,
    // Observations carry the source, license and date shown beside each figure.
    obs: { scheduled: currentValue(id, 'transportation.airports_scheduled'), large: currentValue(id, 'transportation.airports_large') },
  };
}

// World totals, sovereign states and territories together (each airport counted once).
export function airportWorld() {
  const all = airportPlaces();
  const sum = (f) => all.reduce((n, p) => n + f(p), 0);
  return {
    places: all.length,
    total: sum((p) => p.total), scheduled: sum((p) => p.scheduled),
    large: sum((p) => p.counts.large), medium: sum((p) => p.counts.medium), small: sum((p) => p.counts.small),
    heliport: sum((p) => p.counts.heliport), seaplane: sum((p) => p.counts.seaplane),
  };
}

export const airportPath = (id) => `/airports/${id}/`;
export const metres = (ft) => (ft == null ? null : Math.round(ft * 0.3048));
