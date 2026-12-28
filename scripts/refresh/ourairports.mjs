#!/usr/bin/env node
// Refreshes datasets/ourairports from OurAirports (public domain, updated daily,
// mirrored on GitHub). Writes:
//   - observations: per-place counts (airports with scheduled passenger service,
//     large airports) and the list of large airports with scheduled flights;
//   - airports.json: the airport list behind /airports/ and /airports/{id}/
//     (large and medium airports, plus any smaller airport with scheduled flights).
// Closed airports are left out everywhere.
//
//   npm run refresh:airports
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, TODAY, entities, writeObservations } from './lib.mjs';

const URL = 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv';
const RUNWAYS = 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/runways.csv';
const SOURCE = 'ourairports';
const LICENSE = 'public-domain-dedication';

// Minimal RFC 4180 reader (quoted fields, doubled quotes, commas and newlines inside quotes).
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// OurAirports country code (+ region) -> Diplomatica entity id.
const byIso2 = new Map();
{
  const seen = new Map();
  for (const e of entities) if (e.iso2) seen.set(e.iso2, (seen.get(e.iso2) ?? 0) + 1);
  for (const e of entities) if (e.iso2 && seen.get(e.iso2) === 1) byIso2.set(e.iso2, e.id);
}
// French overseas departments are part of France; Bonaire, Sint Eustatius and Saba of the Netherlands.
const FOLD = { GF: 'france', GP: 'france', MQ: 'france', RE: 'france', YT: 'france', BQ: 'netherlands', XP: 'paracel-islands' };
export function entityOf(a) {
  const c = a.iso_country;
  if (c === 'NO' && a.iso_region === 'NO-21') return 'svalbard';
  if (c === 'NO' && a.iso_region === 'NO-22') return 'jan-mayen';
  if (c === 'PS') return /GZA|GZZ|KYS|RFH|DEB/.test(a.iso_region) ? 'gaza-strip' : 'west-bank';
  if (c === 'UM') return /wake/i.test(a.name) ? 'wake-island' : 'united-states-pacific-island-wildlife-refuges';
  return FOLD[c] ?? byIso2.get(c) ?? null;
}

// Official renamings OurAirports has not caught up with.
const RENAMED = {
  // https://www.mot.gov.gh/10/16/1/328/government-reverts-kotoka-international-airport-to-accra-international-airport
  DGAA: ['Kotoka International Airport', 'Accra International Airport'],
};
const currentName = (a) => (RENAMED[a.ident]?.[0] === a.name ? { ...a, name: RENAMED[a.ident][1] } : a);

const TYPES = ['large_airport', 'medium_airport', 'small_airport', 'heliport', 'seaplane_base'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ORDER = ['large', 'medium', 'small', 'seaplane', 'heliport'];
const num = (s) => (s === '' || s == null ? null : Number(s));

// Longest open runway per airport (feet), from runways.csv.
export function longestRunways(csv) {
  const m = new Map();
  for (const r of parseCsv(csv)) {
    const len = Number(r.length_ft);
    if (r.closed === '1' || !(len > 0)) continue;
    if (len > (m.get(r.airport_ident) ?? 0)) m.set(r.airport_ident, len);
  }
  return m;
}

// Records that OurAirports volunteers have marked as duplicates but not yet closed
// ("[Duplicate] ...", "(Duplicate)YEG", "(Misplaced duplicate?) ..."), and stub
// records named only with another airport's IATA code (CA-1292 "YEG"). Left out of
// counts, lists and maps; reported upstream instead.
export function junkRecords(list) {
  const iata = new Set(list.map((a) => a.iata_code).filter(Boolean));
  return new Set(list.filter((a) => /duplicate/i.test(a.name)
    || (iata.has(a.name.trim()) && a.iata_code !== a.name.trim())).map((a) => a.ident));
}

export function build(csv, runways = new Map()) {
  const all = parseCsv(csv).filter((a) => TYPES.includes(a.type)).map(currentName);
  const junk = junkRecords(all);
  const list = all.filter((a) => !junk.has(a.ident));
  const by = new Map();
  for (const a of list) {
    const id = entityOf(a);
    if (!id) continue;
    if (!by.has(id)) by.set(id, []);
    by.get(id).push(a);
  }
  const rows = new Map();
  const airports = {};
  const base = { period: TODAY, as_of: TODAY, source_id: SOURCE, license_id: LICENSE, method: 'reported', retrieved_at: TODAY, url: 'https://ourairports.com/data/' };
  for (const [id, list2] of [...by].sort(([a], [b]) => a.localeCompare(b))) {
    const counts = Object.fromEntries(TYPES.map((t) => [t, list2.filter((a) => a.type === t).length]));
    const sched = list2.filter((a) => a.scheduled_service === 'yes');
    // Main airports, longest runway first (OurAirports has no passenger numbers).
    const rw = (a) => runways.get(a.ident) ?? 0;
    const largeSched = list2.filter((a) => a.type === 'large_airport' && a.scheduled_service === 'yes')
      .sort((a, b) => rw(b) - rw(a) || a.name.localeCompare(b.name));
    const out = [
      { ...base, entity_id: id, field_key: 'transportation.airports_scheduled', value: sched.length, value_num: sched.length, unit: 'airports',
        note: 'Airports, heliports and seaplane bases that OurAirports lists with scheduled passenger service. Community-maintained; counts change as volunteers add and correct entries.' },
      { ...base, entity_id: id, field_key: 'transportation.airports_large', value: counts.large_airport, value_num: counts.large_airport, unit: 'airports',
        note: 'Airports that OurAirports classes as "large" (major airports with heavy traffic, usually international). The class is assigned by OurAirports editors, not by an aviation authority.' },
    ];
    if (largeSched.length) {
      out.push({ ...base, entity_id: id, field_key: 'transportation.major_airports',
        value: { list: largeSched.map((a) => esc(`${a.name}${a.iata_code || a.municipality ? ` (${[a.iata_code, a.municipality].filter(Boolean).join(', ')})` : ''}`)) },
        unit: null, note: 'Airports that OurAirports classes as "large" and that have scheduled passenger service, with their IATA code and the city they serve, longest runway first.' });
    }
    rows.set(id, out);
    // Airport list for the pages: large and medium airports, and smaller ones with scheduled flights.
    const keep = list2.filter((a) => a.type === 'large_airport' || a.type === 'medium_airport' || a.scheduled_service === 'yes');
    airports[id] = {
      counts,
      scheduled: sched.length,
      airports: keep.map((a) => ({
        name: a.name, type: a.type.replace('_airport', '').replace('seaplane_base', 'seaplane'),
        iata: a.iata_code || null, icao: a.icao_code || null, ident: a.ident, city: a.municipality || null, region: a.iso_region,
        lat: Math.round(Number(a.latitude_deg) * 1e4) / 1e4, lon: Math.round(Number(a.longitude_deg) * 1e4) / 1e4,
        elevation_ft: num(a.elevation_ft), runway_ft: runways.get(a.ident) ?? null, scheduled: a.scheduled_service === 'yes', wikipedia: a.wikipedia_link || null,
      })).sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || Number(b.scheduled) - Number(a.scheduled) || (b.runway_ft ?? 0) - (a.runway_ft ?? 0) || a.name.localeCompare(b.name)),
    };
  }
  return { rows, airports };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = await fetch(URL, { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' } });
  if (!res.ok) throw new Error(`OurAirports ${res.status}`);
  const rres = await fetch(RUNWAYS, { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' } });
  if (!rres.ok) throw new Error(`OurAirports runways ${rres.status}`);
  const { rows, airports } = build(await res.text(), longestRunways(await rres.text()));
  // Snapshot fields: an unchanged value keeps its first date.
  const r = writeObservations(SOURCE, rows, { keyOf: (x) => x.field_key, preserve: ['retrieved_at', 'period', 'as_of'] });
  // airports.json keeps its old retrieved date when nothing changed.
  const file = path.join(ROOT, 'datasets', SOURCE, 'airports.json');
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  const same = old && JSON.stringify(old.places) === JSON.stringify(airports);
  // One airport per line keeps the file small and its git diffs readable.
  const lines = Object.entries(airports).map(([id, p]) => `  ${JSON.stringify(id)}: {"counts":${JSON.stringify(p.counts)},"scheduled":${p.scheduled},"airports":[\n${p.airports.map((a) => `    ${JSON.stringify(a)}`).join(',\n')}\n  ]}`);
  fs.writeFileSync(file, `{"retrieved_at":${JSON.stringify(same ? old.retrieved_at : TODAY)},"source":${JSON.stringify(URL)},"license_id":${JSON.stringify(LICENSE)},"places":{\n${lines.join(',\n')}\n}}\n`);
  console.log(`OurAirports: ${r.total} rows (${r.changed} changed) for ${r.entities} places; ${Object.values(airports).reduce((n, p) => n + p.airports.length, 0)} airports listed.`);
}
