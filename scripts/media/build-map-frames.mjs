// Writes data/map-frames.json: for each country's locator map (public/media/maps/map-of-<id>.svg),
// the projection centre and frame that build-media.mjs used. Pages use it to draw points
// (airports) on a copy of the same map at build time, so those maps follow the data
// without being redrawn here.
//
//   node scripts/media/build-map-frames.mjs
import fs from 'node:fs';
import path from 'node:path';
import { mapFrame, featureFor, cached, NE, MAP_W, MAP_H } from './build-media.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const entities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/entities.json'), 'utf8'));
const media = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/media.json'), 'utf8'));
const world50 = JSON.parse(await cached(NE + 'ne_50m_admin_0_countries.geojson', 'natural-earth-5.1.2/ne_50m_admin_0_countries.geojson'));
const hasMap = new Set(media.filter((m) => m.kind === 'locator_map' && m.path === `/media/maps/map-of-${m.entity_id}.svg`).map((m) => m.entity_id));
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const out = { width: MAP_W, height: MAP_H, projection: 'Lambert azimuthal equal-area', frames: {} };
for (const e of entities) {
  // World, oceans and the EU use other layouts; only single-place maps get a frame.
  if (!hasMap.has(e.id) || ['world', 'ocean'].includes(e.kind) || e.id === 'european-union') continue;
  const f = featureFor(e, world50);
  if (!f && !e.centroid) continue;
  const { center, cx, cy, w, h } = mapFrame(e, f);
  out.frames[e.id] = { center: center.map((v) => round(v, 6)), cx: round(cx, 8), cy: round(cy, 8), w: round(w, 8), h: round(h, 8) };
}
fs.writeFileSync(path.join(ROOT, 'data/map-frames.json'), JSON.stringify(out) + '\n');
console.log(`map frames: ${Object.keys(out.frames).length}`);
