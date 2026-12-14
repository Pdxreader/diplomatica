// Builds country images: a flag SVG and a locator map SVG per entity, plus the
// manifest data/media.json that pages and the API read (every image carries its
// source, license, creator and alt text, like every fact on the site).
//
//   node scripts/media/build-media.mjs united-states france   (only these)
//   node scripts/media/build-media.mjs --all                  (every entity)
//
// Inputs are downloaded once into vendor/ (gitignored), pinned to a release tag:
// - Natural Earth 5.1.2 (public domain): country shapes, label points, capitals.
// - flag-icons 7.5.0 (MIT): flag SVGs, keyed by ISO 3166-1 alpha-2.
// The maps are drawn here, so they are Diplomatica's own work (CC BY 4.0).
// After redrawing maps, run scripts/media/build-map-frames.mjs so the airport maps
// (drawn on top of these at build time) stay aligned.
import fs from 'node:fs';
import path from 'node:path';
import { nameIn } from '../../src/lib/data.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const VENDOR = path.join(ROOT, 'vendor');
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/';
const FLAGS = 'https://raw.githubusercontent.com/lipis/flag-icons/v7.5.0/flags/4x3/';

async function cached(url, name) {
  const file = path.join(VENDOR, name);
  if (!fs.existsSync(file)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  return fs.readFileSync(file, 'utf8');
}

const rad = Math.PI / 180;

// Lambert azimuthal equal-area, centred on [lon0, lat0]. Returns null for points
// more than 100 degrees away, so rings near the far side are dropped, not smeared.
function laea([lon0, lat0]) {
  const s0 = Math.sin(lat0 * rad), c0 = Math.cos(lat0 * rad);
  return ([lon, lat]) => {
    const l = (lon - lon0) * rad, p = lat * rad;
    const cosc = s0 * Math.sin(p) + c0 * Math.cos(p) * Math.cos(l);
    if (cosc < Math.cos(100 * rad)) return null;
    const k = Math.sqrt(2 / (1 + cosc));
    return [k * Math.cos(p) * Math.sin(l), -k * (c0 * Math.sin(p) - s0 * Math.cos(p) * Math.cos(l))];
  };
}

// Equal Earth (Šavrič, Patterson & Jenny 2018), for the small world inset.
function equalEarth([lon, lat]) {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  const t = Math.asin(M * Math.sin(lat * rad)), t2 = t * t, t6 = t2 * t2 * t2;
  return [
    (lon * rad * Math.cos(t)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))),
    -t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)),
  ];
}

const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
const ringArea = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); };
const bboxOf = (pts) => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const centroidOf = (r) => { const b = bboxOf(r); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
const angDist = ([a, b], [c, d]) => Math.acos(Math.min(1, Math.sin(b * rad) * Math.sin(d * rad) + Math.cos(b * rad) * Math.cos(d * rad) * Math.cos((a - c) * rad))) / rad;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// SVG path for projected rings, rounded to 0.1 px; points closer than minStep px to
// the last kept point are dropped (a simple radial-distance simplification).
function pathOf(rings, proj, tf, minStep = 2, minArea = 4) {
  let d = '';
  for (const ring of rings) {
    const pts = [];
    for (const c of ring) {
      const p = proj(c);
      if (!p) { pts.length = 0; break; }
      const q = tf(p).map((v) => Math.round(v * 10) / 10);
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(last[0] - q[0], last[1] - q[1]) >= minStep) pts.push(q);
    }
    if (pts.length > 2 && ringArea(pts) >= minArea) d += 'M' + pts.map((p) => `${p[0]} ${p[1]}`).join('L') + 'Z';
  }
  return d;
}

// The main landmass(es) the map frames: biggest parts covering 90% of the area,
// within 50 degrees of the biggest part (so overseas departments don't widen the view).
function mainParts(feature) {
  const parts = polys(feature.geometry).map((p) => ({ p, a: ringArea(p[0]), c: centroidOf(p[0]) })).sort((x, y) => y.a - x.a);
  const total = parts.reduce((s, x) => s + x.a, 0);
  const out = [];
  let sum = 0;
  for (const x of parts) {
    if (sum >= total * 0.9) break;
    if (angDist(x.c, parts[0].c) <= 50) out.push(x.p);
    sum += x.a;
  }
  return out;
}

const sphereMean = (pts) => {
  let x = 0, y = 0, z = 0;
  for (const [lon, lat] of pts) { x += Math.cos(lat * rad) * Math.cos(lon * rad); y += Math.cos(lat * rad) * Math.sin(lon * rad); z += Math.sin(lat * rad); }
  return [Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad];
};
const W = 800, H = 560;
// Natural Earth codes that differ from our iso3, and kinds that get no locator map.
// Keep the biggest countries' labels; drop any that would overlap a kept label or a box.
const placed = (labels, boxes) => {
  const kept = [], taken = [...boxes];
  for (const l of [...labels].sort((a, b) => b.area - a.area)) {
    if (taken.some((b) => hits(l, b))) continue;
    kept.push(l);
    const hw = l.t.length * 3.6;
    taken.push([l.x - hw - 4, l.y - 15, l.x + hw + 4, l.y + 6]);
  }
  return kept;
};
// One ring per island group: points closer than 40 px share a ring.
const ringsAt = (pts) => {
  const kept = [];
  for (const p of pts) if (p[0] > -10 && p[0] < W + 10 && p[1] > -10 && p[1] < H + 10 && !kept.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 40)) kept.push(p);
  return kept.map(([x, y]) => `<circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="14"/>`).join('');
};
const NE_A3 = { kosovo: 'KOS' };
// The Natural Earth 1:50m shape for an entity, or null.
export const featureFor = (e, world50) => {
  const a3 = NE_A3[e.id] ?? e.iso3;
  return a3 ? world50.features.find((x) => x.properties.ISO_A3_EH === a3 || x.properties.ADM0_A3 === a3) ?? null : null;
};
export { W as MAP_W, H as MAP_H, cached, NE };
const NO_MAP = new Set(['ocean', 'world']);
// Does a centred neighbour label (about 7 px per character) overlap a box?
const hits = (l, b) => { const hw = l.t.length * 3.6; return l.x + hw > b[0] && l.x - hw < b[2] && l.y + 4 > b[1] && l.y - 13 < b[3]; };

// feature is the Natural Earth shape, or null for places too small for Natural
// Earth's 1:50m data: those get a marker at the entity's centroid instead.
// The locator map's view: projection centre and the frame in projected units. Saved
// to data/map-frames.json (scripts/media/build-map-frames.mjs) so pages can draw extra
// points, such as airports, on top of the same map at build time.
export function mapFrame(e, feature) {
  const main = feature ? mainParts(feature) : [];
  // Centre on the mean of the parts' centres as 3D vectors, so places that cross
  // the 180th meridian (Kiribati, Fiji) don't get centred on the other side of the world.
  const center = feature ? sphereMean(main.map((p) => centroidOf(p[0]))) : [e.centroid[1], e.centroid[0]];
  const proj = laea(center);
  const pb = feature ? bboxOf(main.flatMap((p) => p[0]).map(proj).filter(Boolean)) : [0, 0, 0, 0];
  // Fit with 18% padding, and never zoom closer than ~6 degrees across (12 for markers).
  const minSpan = (feature ? 6 : 12) * rad;
  let [x0, y0, x1, y1] = pb;
  let w = Math.max(x1 - x0, minSpan), h = Math.max(y1 - y0, minSpan * (H / W));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (w / h > W / H) h = w * (H / W); else w = h * (W / H);
  w *= 1.36; h *= 1.36;
  return { center, cx, cy, w, h, main };
}

function locatorMap(e, feature, world50, world110, capital) {
  const { center, cx, cy, w, h, main } = mapFrame(e, feature);
  const proj = laea(center);
  const k = W / w;
  const tf = ([x, y]) => [(x - (cx - w / 2)) * k, (y - (cy - h / 2)) * k];
  const inView = (pts) => { const b = bboxOf(pts); return b[2] > -20 && b[0] < W + 20 && b[3] > -20 && b[1] < H + 20; };

  const others = [], labels = [];
  for (const f of world50.features) {
    if (f === feature || feature?.properties.members?.has(f.properties.ADM0_A3)) continue;
    const proj2 = (c) => proj(c);
    const rings = polys(f.geometry).flatMap((p) => p).filter((r) => {
      const pts = r.map(proj2);
      return pts.every(Boolean) && inView(pts.map(tf));
    });
    if (!rings.length) continue;
    others.push(pathOf(rings, proj, tf));
    const lp = proj([f.properties.LABEL_X, f.properties.LABEL_Y]);
    const area = rings.reduce((s, r) => s + ringArea(r.map(proj).map(tf)), 0);
    if (lp && area > 2500) {
      const [lx, ly] = tf(lp);
      if (lx > 40 && lx < W - 40 && ly > 20 && ly < H - 20) labels.push({ x: lx, y: ly, t: f.properties.NAME, area });
    }
  }
  const self = feature ? pathOf(polys(feature.geometry).flatMap((p) => p), proj, tf, 1.5, 0) : '';
  // Ring marker when the place is too small to see (or has no shape at all).
  const selfBox = feature ? bboxOf(main.flatMap((p) => p[0]).map(proj).filter(Boolean).map(tf)) : null;
  const [mx, my] = tf(proj(center));
  const selfArea = feature ? polys(feature.geometry).reduce((sum, p) => { const q = p[0].map(proj); return q.every(Boolean) ? sum + ringArea(q.map(tf)) : sum; }, 0) : 0;
  const marker = !selfBox || Math.max(selfBox[2] - selfBox[0], selfBox[3] - selfBox[1]) < 14 || selfArea < 150
    ? ringsAt(feature ? polys(feature.geometry).map((p) => proj(centroidOf(p[0]))).filter(Boolean).map(tf) : [[mx, my]]) : '';

  // World inset (Equal Earth, 1:110m), bottom left, with the main map's extent marked.
  const IW = 170, IH = 83, IX = 12, IY = H - IH - 12, ik = IW / (2 * 2.7066);
  const itf = ([x, y]) => [IX + IW / 2 + x * ik, IY + IH / 2 + y * ik];
  const world = world110.features.map((f) => pathOf(polys(f.geometry).flatMap((p) => p), equalEarth, itf, 2, 3)).join('');
  const f110 = feature ? world110.features.filter((f) => f.properties.ADM0_A3 === feature.properties.ADM0_A3 || feature.properties.members?.has(f.properties.ADM0_A3)) : [];
  const insetSelf = f110.map((f) => pathOf(polys(f.geometry).flatMap((p) => p), equalEarth, itf, 0.5, 0)).join('');
  const [ix, iy] = itf(equalEarth(center));

  let cap = '', capBox = null;
  if (capital) {
    const p = proj(capital.coords);
    if (p) {
      const [x, y] = tf(p);
      capBox = [x - 12 - (x < W - 170 ? 0 : 160), y - 14, x + 12 + (x < W - 170 ? 160 : 0), y + 14];
      const right = x < W - 170;
      cap = `<circle class="cap" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/><text class="capl" x="${(x + (right ? 9 : -9)).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${right ? 'start' : 'end'}">${esc(capital.name)}</text>`;
    }
  }

  const title = feature?.properties.members
    ? `Map of the ${feature.properties.members.size} member states of ${nameIn(e)}, and their location in the world`
    : `Map of ${nameIn(e)}${capital ? ` with its capital, ${capital.name}` : ''}, and its location in the world`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
<title id="t">${esc(title)}</title>
<style>
.sea{fill:#dfe9ea}.land{fill:#efebe1;stroke:#fff;stroke-width:.8}.self{fill:#0e5a63;stroke:#0e5a63;stroke-width:.8}
.lab{font:500 13px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#6f747c;text-anchor:middle}
.cap{fill:#fff;stroke:#1a1d21;stroke-width:2}.capl{font:700 15px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#1a1d21;paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round}
.ibg{fill:#fff;stroke:#c9c3b5}.iw{fill:#d9d4c7}.is{fill:#0e5a63}.ip{fill:none;stroke:#a5772a;stroke-width:1.5}.ring{fill:none;stroke:#0e5a63;stroke-width:3}.members{stroke:#fff}
@media (prefers-color-scheme:dark){.sea{fill:#1b2428}.land{fill:#2b3035;stroke:#1b2428}.self{fill:#6cc3c9;stroke:#6cc3c9}.lab{fill:#8e9399}.cap{fill:#1a1d21;stroke:#ecebe6}.capl{fill:#ecebe6;stroke:#1a1d21}.ibg{fill:#1a1d21;stroke:#2f343a}.iw{fill:#3a4047}.is{fill:#6cc3c9}.ip{stroke:#d7aa5c}.ring{stroke:#6cc3c9}.members{stroke:#1b2428}}
</style>
<rect class="sea" width="${W}" height="${H}"/>
<path class="land" d="${others.join('')}"/>
<path class="self${feature?.properties.members ? ' members' : ''}" d="${self}"/>${marker}
${placed(labels, [[IX - 4, IY - 4, IX + IW + 4, IY + IH + 4], ...(capBox ? [capBox] : [])]).map((l) => `<text class="lab" x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}">${esc(l.t)}</text>`).join('')}
${cap}
<rect class="ibg" x="${IX - 4}" y="${IY - 4}" width="${IW + 8}" height="${IH + 8}" rx="6"/>
<path class="iw" d="${world}"/><path class="is" d="${insetSelf}"/>
<circle class="ip" cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="9"/>
</svg>
`;
}

// Whole-world map (Equal Earth, 1:110m) for the World page and the five oceans, with
// the ocean's Natural Earth marine polygons highlighted.
function worldMap(e, world110, oceans) {
  const k = W / (2 * 2.7066 * 1.04), oy = H / 2;
  const tf = ([x, y]) => [W / 2 + x * k, oy + y * k];
  const land = world110.features.map((f) => pathOf(polys(f.geometry).flatMap((p) => p), equalEarth, tf, 1.5, 2)).join('');
  // Ocean outlines follow parallels and meridians with few vertices: add one every degree so
  // they curve with the projection.
  const dense = (ring) => ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])));
    return Array.from({ length: Math.max(n, 1) }, (_, j) => [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
  });
  const sea = oceans.map((f) => pathOf(polys(f.geometry).flatMap((p) => p).map(dense), equalEarth, tf, 1.5, 0)).join('');
  const globe = [];
  for (let lat = -90; lat <= 90; lat += 2) globe.push(tf(equalEarth([180, lat])));
  for (let lat = 90; lat >= -90; lat -= 2) globe.push(tf(equalEarth([-180, lat])));
  const outline = 'M' + globe.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + 'Z';
  const labels = oceans.map((f) => {
    const [x, y] = tf(equalEarth([f.properties.label_x ?? centroidOf(polys(f.geometry)[0][0])[0], f.properties.label_y ?? centroidOf(polys(f.geometry)[0][0])[1]]));
    return `<text class="olab" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${esc(f.properties.name.replace(/\b([A-Z])([A-Z]+)\b/g, (m, a, b) => a + b.toLowerCase()))}</text>`;
  }).join('');
  const title = oceans.length ? `World map with ${nameIn(e)} highlighted` : 'Map of the world';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
<title id="t">${esc(title)}</title>
<style>
.bg{fill:#f8f6f1}.sea{fill:#dfe9ea}.hi{fill:#0e5a63;fill-opacity:.55}.land{fill:#efebe1;stroke:#fff;stroke-width:.6}
.olab{font:600 14px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#0b4a52;text-anchor:middle;paint-order:stroke;stroke:#dfe9ea;stroke-width:4px}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.sea{fill:#1b2428}.hi{fill:#6cc3c9;fill-opacity:.45}.land{fill:#2b3035;stroke:#1b2428}.olab{fill:#8fd6db;stroke:#1b2428}}
</style>
<rect class="bg" width="${W}" height="${H}"/>
<path class="sea" d="${outline}"/>
<path class="hi" d="${sea}"/>
<path class="land" d="${land}"/>
${labels}
</svg>
`;
}

// Flags for places without their own ISO code: the flag flown there.
const FLAG_OF = {
  akrotiri: ['gb', 'the United Kingdom'], dhekelia: ['gb', 'the United Kingdom'],
  'ashmore-and-cartier-islands': ['au', 'Australia'], 'coral-sea-islands': ['au', 'Australia'],
  'clipperton-island': ['fr', 'France'], 'navassa-island': ['us', 'the United States'], 'wake-island': ['us', 'the United States'],
  'european-union': ['eu', 'the European Union'],
};
const EU_MEMBERS = new Set(['AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE']);
// Polar oceans as latitude bands (north of 66.5 N; south of 60 S, the Antarctic Treaty line).
const band = (name, lat0, lat1) => ({ properties: { name, label_x: 0, label_y: (lat0 + lat1) / 2 }, geometry: { type: 'Polygon', coordinates: [[[-180, lat0], [180, lat0], [180, lat1], [-180, lat1], [-180, lat0]]] } });
const OCEAN_BANDS = { 'arctic-ocean': band('Arctic Ocean', 66.5, 90), 'southern-ocean': band('Southern Ocean', -90, -60) };
const OCEANS = {
  'atlantic-ocean': ['North Atlantic Ocean', 'South Atlantic Ocean'],
  'indian-ocean': ['INDIAN OCEAN'], 'pacific-ocean': ['North Pacific Ocean', 'South Pacific Ocean'],
};

async function main() {
  const args = process.argv.slice(2);
  const entities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/entities.json'), 'utf8'));
  const ids = args.includes('--all') ? entities.map((e) => e.id) : args;
  if (!ids.length) throw new Error('Name entity ids, or pass --all');

  const world50 = JSON.parse(await cached(NE + 'ne_50m_admin_0_countries.geojson', 'natural-earth-5.1.2/ne_50m_admin_0_countries.geojson'));
  const world110 = JSON.parse(await cached(NE + 'ne_110m_admin_0_countries.geojson', 'natural-earth-5.1.2/ne_110m_admin_0_countries.geojson'));
  const places = JSON.parse(await cached(NE + 'ne_50m_populated_places_simple.geojson', 'natural-earth-5.1.2/ne_50m_populated_places_simple.geojson'));
  const marine = JSON.parse(await cached(NE + 'ne_110m_geography_marine_polys.geojson', 'natural-earth-5.1.2/ne_110m_geography_marine_polys.geojson'));

  const manifestFile = path.join(ROOT, 'data/media.json');
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : [];
  const keep = manifest.filter((m) => !ids.includes(m.entity_id) || !['flag', 'locator_map'].includes(m.kind));
  const today = new Date().toISOString().slice(0, 10);

  for (const id of ids) {
    const e = entities.find((x) => x.id === id);
    if (!e) throw new Error(`Unknown entity ${id}`);

    const flagCode = e.iso2?.toLowerCase() ?? FLAG_OF[id]?.[0];
    if (flagCode) {
      const r = await fetch(FLAGS + flagCode + '.svg');
      if (r.ok) {
        fs.mkdirSync(path.join(ROOT, 'public/media/flags'), { recursive: true });
        fs.writeFileSync(path.join(ROOT, `public/media/flags/flag-of-${id}.svg`), await r.text());
        keep.push({
          entity_id: id, kind: 'flag', path: `/media/flags/flag-of-${id}.svg`, width: 640, height: 480,
          alt: e.iso2 || id === 'european-union' ? `Flag of ${nameIn(e)}` : `Flag of ${FLAG_OF[id][1]}, flown in ${nameIn(e)}`,
          creator: 'flag-icons contributors', source_url: `https://github.com/lipis/flag-icons/blob/v7.5.0/flags/4x3/${flagCode}.svg`,
          license_id: 'mit', retrieved: today,
        });
      } else console.warn(`no flag for ${id} (${flagCode})`);
    }

    const MAP_ROW = { creator: 'Diplomatica', source_url: 'https://www.naturalearthdata.com/', based_on: 'Natural Earth 5.1.2 (public domain)', license_id: 'cc-by-4.0', retrieved: today };
    fs.mkdirSync(path.join(ROOT, 'public/media/maps'), { recursive: true });
    if (e.kind === 'world' || OCEANS[id] || OCEAN_BANDS[id]) {
      const oceans = OCEAN_BANDS[id] ? [OCEAN_BANDS[id]] : (OCEANS[id] ?? []).map((n) => marine.features.find((m) => m.properties.name === n)).filter(Boolean);
      fs.writeFileSync(path.join(ROOT, `public/media/maps/map-of-${id}.svg`), worldMap(e, world110, oceans));
      keep.push({ entity_id: id, kind: 'locator_map', path: `/media/maps/map-of-${id}.svg`, width: W, height: H,
        alt: oceans.length ? `World map with ${nameIn(e)} highlighted.` : 'Map of the world.', ...MAP_ROW });
      continue;
    }
    if (id === 'european-union') {
      const members = world50.features.filter((x) => EU_MEMBERS.has(x.properties.ADM0_A3));
      const eu = { properties: { ADM0_A3: 'EU', members: EU_MEMBERS }, geometry: { type: 'MultiPolygon', coordinates: members.flatMap((m) => polys(m.geometry)) } };
      const bxl = places.features.find((p) => p.properties.adm0cap === 1 && p.properties.adm0_a3 === 'BEL');
      fs.writeFileSync(path.join(ROOT, `public/media/maps/map-of-${id}.svg`), locatorMap(e, eu, world50, world110, bxl && { name: 'Brussels', coords: bxl.geometry.coordinates }));
      keep.push({ entity_id: id, kind: 'locator_map', path: `/media/maps/map-of-${id}.svg`, width: W, height: H,
        alt: `Map of the ${EU_MEMBERS.size} member states of the European Union, with Brussels marked. A small world map shows where they are.`, ...MAP_ROW });
      continue;
    }

    const f = featureFor(e, world50);
    if (!f && (!e.centroid || NO_MAP.has(e.kind))) { console.warn(`no map for ${id}`); continue; }
    if (!f) console.warn(`marker map for ${id}`);
    const capF = f && places.features.find((p) => p.properties.adm0cap === 1 && p.properties.adm0_a3 === f.properties.ADM0_A3);
    const capital = capF ? { name: e.capital || capF.properties.name, coords: capF.geometry.coordinates } : null;
    fs.mkdirSync(path.join(ROOT, 'public/media/maps'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, `public/media/maps/map-of-${id}.svg`), locatorMap(e, f, world50, world110, capital));
    keep.push({
      entity_id: id, kind: 'locator_map', path: `/media/maps/map-of-${id}.svg`, width: W, height: H,
      alt: `Map of ${nameIn(e)} and its neighbors${capital ? `, with ${capital.name} marked` : ''}. A small world map shows where it is.`,
      creator: 'Diplomatica', source_url: 'https://www.naturalearthdata.com/', based_on: 'Natural Earth 5.1.2 (public domain)',
      license_id: 'cc-by-4.0', retrieved: today,
    });
  }

  keep.sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.kind.localeCompare(b.kind));
  fs.writeFileSync(manifestFile, JSON.stringify(keep, null, 2) + '\n');
  console.log(`media: ${ids.length} entities, ${keep.length} images in manifest`);
}

// Run only when called as a script (build-map-frames.mjs imports the helpers above).
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main().catch((err) => { console.error(err); process.exit(1); });
