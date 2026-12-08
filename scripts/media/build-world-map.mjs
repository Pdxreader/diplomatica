#!/usr/bin/env node
// Builds data/world-map.json: one simplified SVG path per country (Natural Earth
// 1:110m, public domain, Equal Earth projection), keyed by Diplomatica entity id.
// Ranking pages colour these paths to draw a world map of each indicator.
//
//   node scripts/media/build-world-map.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const URL110 = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_countries.geojson';
const CACHE = path.join(ROOT, 'vendor/natural-earth-5.1.2/ne_110m_admin_0_countries.geojson');
if (!fs.existsSync(CACHE)) {
  const r = await fetch(URL110);
  if (!r.ok) throw new Error(`${r.status} ${URL110}`);
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, Buffer.from(await r.arrayBuffer()));
}
const world = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
const entities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/entities.json'), 'utf8'));
const byIso3 = new Map(entities.filter((e) => e.iso3).map((e) => [e.iso3, e.id]));

const rad = Math.PI / 180;
function equalEarth([lon, lat]) {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  const t = Math.asin(M * Math.sin(lat * rad)), t2 = t * t, t6 = t2 * t2 * t2;
  const x = (2 * Math.sqrt(3) * lon * rad * Math.cos(t)) / (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1));
  const y = t * (A4 * t6 * t2 + A3 * t6 + A2 * t2 + A1);
  return [x, y];
}
// Fit [-180..180] x [-60..85] into 1000 wide.
const [x0] = equalEarth([-180, 0]), [x1] = equalEarth([180, 0]);
const [, yTop] = equalEarth([0, 85]), [, yBot] = equalEarth([0, -60]);
const W = 1000, k = W / (x1 - x0), H = Math.round((yTop - yBot) * k);
const proj = (p) => { const [x, y] = equalEarth(p); return [(x - x0) * k, (yTop - y) * k]; };
const ring = (r) => { const pts = r.filter((p) => p[1] > -60).map(proj).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`); return pts.length > 2 ? `M${pts.join('L')}Z` : ''; };
const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

const out = { width: W, height: H, source: 'Natural Earth 1:110m admin 0 countries v5.1.2 (public domain), Equal Earth projection', paths: {} };
let unmatched = [];
for (const f of world.features) {
  const p = f.properties;
  const id = (p.ADM0_A3 === 'KOS' ? 'kosovo' : null) ?? byIso3.get(p.ISO_A3_EH) ?? byIso3.get(p.ADM0_A3) ?? byIso3.get(p.ISO_A3);
  const d = polys(f.geometry).map((poly) => poly.map(ring).join('')).join('');
  if (!d) continue;
  if (id) out.paths[id] = (out.paths[id] ?? '') + d;
  else { out.paths[`_${p.ADM0_A3}`] = d; unmatched.push(p.NAME); }
}
fs.writeFileSync(path.join(ROOT, 'data/world-map.json'), JSON.stringify(out) + '\n');
console.log(`world map: ${Object.keys(out.paths).length} shapes, ${W}x${H}; not matched: ${unmatched.join(', ') || 'none'}`);
