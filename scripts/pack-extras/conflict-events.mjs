#!/usr/bin/env node
// Geocoded conflict events for the Country Data Pack, from the UCDP Georeferenced Event
// Dataset (GED), Uppsala Conflict Data Program, CC BY 4.0 ("All datasets are free of charge
// and licensed under CC BY 4.0", ucdp.uu.se/downloads). Credit: Sundberg & Melander 2013,
// and Davies et al. 2025 (the citations UCDP asks for are in LICENSES.md).
// Writes exports/raw/conflict-events/events.json (one row per event) and
// country-month.json (events and deaths by place, month and type of violence).
//
//   node scripts/pack-extras/conflict-events.mjs   (needs ucdp.uu.se and the unzip command)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { download, writeRaw, entityByIso3 } from './common.mjs';
import { csvRows } from './csv-stream.mjs';
import { iso3ForGw } from '../lib/gw.mjs';

export const VERSION = '26.1';
export const URL = `https://ucdp.uu.se/downloads/ged/ged${VERSION.replace('.', '')}-csv.zip`;
export const VIOLENCE = { 1: 'state-based', 2: 'non-state', 3: 'one-sided' };

const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
export function eventRow(r) {
  const year = num(r.year);
  const iso3 = iso3ForGw(num(r.country_id), year);
  return {
    event_id: `ged-${r.id}`, entity_id: (iso3 && entityByIso3.get(iso3)) ?? null, country: r.country || null, year,
    date_start: (r.date_start ?? '').slice(0, 10) || null, date_end: (r.date_end ?? '').slice(0, 10) || null,
    violence_type: VIOLENCE[r.type_of_violence] ?? null, conflict_name: r.conflict_name || null, dyad_name: r.dyad_name || null,
    side_a: r.side_a || null, side_b: r.side_b || null, adm_1: r.adm_1 || null, adm_2: r.adm_2 || null, place: r.where_coordinates || null,
    latitude: num(r.latitude), longitude: num(r.longitude), location_precision: num(r.where_prec), date_precision: num(r.date_prec),
    deaths_best: num(r.best), deaths_low: num(r.low), deaths_high: num(r.high), deaths_civilians: num(r.deaths_civilians),
    source_id: 'ucdp-ged', license_id: 'cc-by-4.0',
  };
}
export function countryMonth(events) {
  const by = new Map();
  for (const e of events) {
    if (!e.entity_id || !e.date_start) continue;
    const k = `${e.entity_id}|${e.date_start.slice(0, 7)}|${e.violence_type}`;
    let a = by.get(k);
    if (!a) by.set(k, (a = { entity_id: e.entity_id, month: e.date_start.slice(0, 7), violence_type: e.violence_type, events: 0, deaths_best: 0, deaths_civilians: 0 }));
    a.events++; a.deaths_best += e.deaths_best ?? 0; a.deaths_civilians += e.deaths_civilians ?? 0;
  }
  return [...by.values()].sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.month.localeCompare(b.month) || String(a.violence_type).localeCompare(String(b.violence_type)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ged-'));
  fs.writeFileSync(path.join(tmp, 'ged.zip'), await download(URL));
  execFileSync('unzip', ['-o', '-q', path.join(tmp, 'ged.zip'), '-d', tmp]);
  const csv = fs.readdirSync(tmp).find((f) => f.endsWith('.csv'));
  const events = [];
  for await (const r of csvRows(fs.createReadStream(path.join(tmp, csv)))) events.push(eventRow(r));
  fs.rmSync(tmp, { recursive: true, force: true });
  writeRaw('conflict-events', 'events.json', { version: VERSION, retrieved_at: new Date().toISOString().slice(0, 10), rows: events });
  writeRaw('conflict-events', 'country-month.json', { version: VERSION, rows: countryMonth(events) });
  console.log(`UCDP GED ${VERSION}: ${events.length} events, ${events.filter((e) => !e.entity_id).length} without a place match`);
}
