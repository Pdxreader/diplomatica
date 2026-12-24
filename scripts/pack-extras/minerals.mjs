#!/usr/bin/env node
// Mineral production, capacity and reserves by country for the Country Data Pack, from the
// USGS Mineral Commodity Summaries 2026 data release (US government work, public domain,
// doi:10.5066/P1WKQ63T). ScienceBase is not reachable from the cloud container, so this reads
// the DataHub "world-mineral-production" copy of that release at a pinned commit; the copy
// records the original file's name and SHA-256 in archive/PROVENANCE.md.
// Adds our place ids, tonnes, share of the world total and rank among producers. Writes
// exports/raw/minerals/minerals.json.
//
//   node scripts/pack-extras/minerals.mjs   (NODE_USE_ENV_PROXY=1 in the cloud container)
import crypto from 'node:crypto';
import { download, writeRaw, entities } from './common.mjs';
import { parseCsv } from '../refresh/ourairports.mjs';

export const COMMIT = '0112000a5007234daa743afd580dea4fdad1a3bf';
export const URL = `https://raw.githubusercontent.com/datasets/world-mineral-production/${COMMIT}/data/mineral-statistics.csv`;
const NAMES = new Map(entities.map((e) => [e.name, e.id]));
for (const [n, id] of [['Congo (Kinshasa)', 'democratic-republic-of-the-congo'], ['Côte d’Ivoire', 'cote-divoire'], ['Korea, North', 'north-korea'], ['Korea, Republic of', 'south-korea'], ['World total', 'world']]) NAMES.set(n, id);
const TONNES = { 'metric tons': 1, 'thousand metric tons': 1e3, 'million metric tons': 1e6, kilograms: 1e-3 };
// USGS adds "rounded" to the name of its world totals; without it the total and the country rows match.
export const measured = (d) => d.replace(/\s*[:,]\s*rounded$/i, '').trim();

export function mineralRows(raw) {
  const rows = raw.map((r) => {
    const entity_id = NAMES.get(r.country) ?? null;
    const num = r.value === '' ? null : Number(r.value);
    const what = measured(r.detail);
    return {
      mineral_id: crypto.createHash('sha1').update([r.commodity, r.country, r.measure, what, r.unit, r.year].join('|')).digest('hex').slice(0, 16),
      entity_id, country_name: r.country, commodity: r.commodity, us_critical_mineral: r.critical_mineral === 'true', measure: r.measure.toLowerCase(), measured_as: what,
      year: Number(r.year), value_num: num, unit: r.unit, value_text: r.value_text || null, value_tonnes: num != null && TONNES[r.unit] ? +(num * TONNES[r.unit]).toPrecision(12) : null,
      world_share_pct: null, rank: null, value_kind: r.measure === 'Reserves' || /estimated/i.test(r.notes) ? 'estimate' : 'official', note: r.notes || null,
      source_id: 'usgs-mcs', license_id: 'public-domain-us-gov',
    };
  });
  const groups = new Map();
  for (const r of rows) { const k = [r.commodity, r.measure, r.measured_as, r.unit, r.year].join('|'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  for (const g of groups.values()) {
    // Without a world total USGS is listing unlike things side by side (boron ores), so no rank.
    const total = g.find((r) => r.entity_id === 'world');
    if (!total) continue;
    const world = total.value_num;
    const places = g.filter((r) => r.entity_id && r.entity_id !== 'world' && r.value_num != null).sort((a, b) => b.value_num - a.value_num);
    // USGS leaves withheld output (W) out of its world total, and some totals are rounded, so
    // a share above 100% means the two are not comparable: leave it blank.
    for (const r of places) {
      if (world > 0 && r.value_num <= world) r.world_share_pct = +((r.value_num / world) * 100).toFixed(1);
      if (r.value_num > 0) r.rank = 1 + places.filter((p) => p.value_num > r.value_num).length;
    }
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = mineralRows(parseCsv((await download(URL)).toString('utf8')));
  const lost = [...new Set(rows.filter((r) => !r.entity_id).map((r) => r.country_name))];
  writeRaw('minerals', 'minerals.json', { edition: 'Mineral Commodity Summaries 2026', url: URL, retrieved_at: new Date().toISOString().slice(0, 10), rows });
  console.log(`minerals: ${rows.length} rows, ${new Set(rows.map((r) => r.commodity)).size} commodities; no place id: ${lost.join(', ') || 'none'}`);
}
