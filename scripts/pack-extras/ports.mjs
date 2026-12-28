#!/usr/bin/env node
// Strategic ports for the Country Data Pack, from the World Port Index (NGA Publication
// 150, National Geospatial-Intelligence Agency). US government work, public domain.
// About 3,800 ports with harbor size and type, depths, maximum vessel size, cranes, repair,
// dry docks, supplies and coordinates. Every column of the source is kept (snake_case),
// plus entity_id. Writes exports/raw/ports/ports.json.
//
//   node scripts/pack-extras/ports.mjs   (needs msi.nga.mil)
import { download, writeRaw, entityByIso2 } from './common.mjs';
import { parseCsv } from '../refresh/ourairports.mjs';
import { placeOf } from './sanctions.mjs';

export const URL = 'https://msi.nga.mil/api/publications/download?type=view&key=16920959/SFH00000/UpdatedPub150.csv';
export const snake = (h) => h.replace(/\(m\)/gi, 'm').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase();
export function portRows(rows) {
  return rows.map((r) => {
    const o = {};
    for (const [k, v] of Object.entries(r)) o[snake(k)] = v === '' ? null : v;
    const loc = String(o.un_locode ?? '').replace(/\s+/g, '');
    const entity = placeOf(o.country_code) ?? (loc.length >= 2 ? entityByIso2.get(loc.slice(0, 2).toUpperCase()) : null) ?? null;
    return { port_id: `wpi-${o.world_port_index_number}`, entity_id: entity, ...o, source_id: 'nga-wpi', license_id: 'public-domain-us-gov' };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = portRows(parseCsv((await download(URL)).toString('utf8').replace(/^\uFEFF/, '')));
  writeRaw('ports', 'ports.json', { retrieved_at: new Date().toISOString().slice(0, 10), rows });
  console.log(`World Port Index: ${rows.length} ports, ${rows.filter((r) => !r.entity_id).length} without a place match; columns: ${Object.keys(rows[0] ?? {}).length}`);
}
