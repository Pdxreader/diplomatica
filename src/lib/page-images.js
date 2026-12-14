// Images drawn at build time from the site's own data, for pages that had none:
// holiday calendars, airport maps, continent maps and the capital-cities map. Each is
// an SVG served under /media/ (src/pages/media/), Diplomatica's own work under CC BY 4.0,
// drawn from data that is public domain or MIT licensed (Natural Earth, OurAirports,
// python-holidays, the CIA World Factbook final edition). The pages show each image with
// alt text, a visible caption and credit, and an ImageObject carrying the licence.
import fs from 'node:fs';
import path from 'node:path';
import { SITE, getEntity, currentValues, nameIn, NameIn } from './data.js';
import { holidaysFor, holidayCount, holidaySource } from './holidays.js';
import { placeAirports } from './airports.js';
import { capitalRows, continentGroups, CONTINENTS } from './guides-data.js';

const ROOT = process.cwd();
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/';

// ---- schema.org ----------------------------------------------------------------
// An ImageObject for an image Diplomatica drew, with the licence fields Google's image
// report asks for (creator, creditText, copyrightNotice, license, acquireLicensePage).
export function drawnImageObject(img, { lang = 'en', about } = {}) {
  return {
    '@type': 'ImageObject',
    '@id': `${SITE}${img.path}`,
    contentUrl: `${SITE}${img.path}`,
    url: `${SITE}${img.path}`,
    encodingFormat: 'image/svg+xml',
    width: img.width, height: img.height,
    name: img.name ?? img.alt,
    caption: img.caption ?? img.alt,
    description: img.alt,
    inLanguage: lang,
    representativeOfPage: true,
    ...(about ? { contentLocation: about } : {}),
    ...(img.basedOn ? { isBasedOn: img.basedOn } : {}),
    creator: { '@type': 'Organization', name: 'Diplomatica', url: `${SITE}/` },
    creditText: 'Diplomatica',
    copyrightNotice: 'Diplomatica',
    license: CC_BY,
    acquireLicensePage: `${SITE}/image-credits/#drawn`,
  };
}

// ---- Holiday calendars -----------------------------------------------------------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const weekendOf = (id) => currentValues(id).get('travel.weekend_days')?.value?.text ?? 'Saturday and Sunday';

export const holidayImagePath = (id, year) => `/media/holidays/${id}-public-holidays-${year}.svg`;
export function holidayImage(id, year) {
  const h = holidaysFor(id, year);
  if (!h?.rows.length) return null;
  const e = getEntity(id);
  const n = holidayCount(h.rows);
  return {
    path: holidayImagePath(id, year), width: 1200, height: 940,
    name: `${NameIn(e)} public holidays ${year} calendar`,
    alt: `${year} calendar for ${nameIn(e)} with its ${n} public holidays highlighted and named under each month.`,
    caption: `Calendar of public holidays in ${e.name}, ${year}`,
    basedOn: holidaySource()?.url,
  };
}

// Twelve month grids (weeks start on Monday), holidays filled, weekend days in grey,
// and the holiday names listed under each month. Source and licence in the footer.
export function holidayCalendarSvg(id, year) {
  const e = getEntity(id);
  const { obs, rows } = holidaysFor(id, year);
  const src = holidaySource();
  const weekend = weekendOf(id);
  const n = holidayCount(rows);
  const byDate = new Map();
  for (const r of rows) byDate.set(r.date, [...(byDate.get(r.date) ?? []), ...r.names]);
  const observedOnly = (d) => byDate.get(d)?.every((x) => /observed/i.test(x));
  const W = 1200, H = 940, MX = 40, top = 118, colW = 280, rowH = 262, cell = 36;
  let body = '';
  for (let m = 0; m < 12; m++) {
    const x0 = MX + (m % 4) * colW, y0 = top + Math.floor(m / 4) * rowH;
    body += `<text class="mon" x="${x0}" y="${y0}">${MONTHS[m]}</text>`;
    DAYS.forEach((d, i) => { body += `<text class="dow${weekend.includes(d) ? ' we' : ''}" x="${x0 + i * cell + cell / 2}" y="${y0 + 22}">${d.slice(0, 2)}</text>`; });
    const first = new Date(Date.UTC(+year, m, 1));
    const offset = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(+year, m + 1, 0)).getUTCDate();
    for (let d = 1; d <= days; d++) {
      const pos = offset + d - 1, cx = x0 + (pos % 7) * cell + cell / 2, cy = y0 + 44 + Math.floor(pos / 7) * 22;
      const iso = `${year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = DAYS[(first.getUTCDay() + 6 + d - 1) % 7];
      if (byDate.has(iso)) body += `<circle class="${observedOnly(iso) ? 'obs' : 'hol'}" cx="${cx}" cy="${cy - 4.5}" r="10"/>`;
      const cls = byDate.has(iso) ? (observedOnly(iso) ? 'd do' : 'd dh') : weekend.includes(dow) ? 'd we' : 'd';
      body += `<text class="${cls}" x="${cx}" y="${cy}">${d}</text>`;
    }
    // Holiday names for the month, up to three lines.
    const names = rows.filter((r) => +r.date.slice(5, 7) === m + 1).map((r) => `${+r.date.slice(8, 10)} ${r.names.join(' / ')}`);
    const shown = names.length > 3 ? [...names.slice(0, 2), `+${names.length - 2} more`] : names;
    shown.forEach((t, i) => { body += `<text class="nm" x="${x0}" y="${y0 + 192 + i * 17}">${esc(t.length > 38 ? `${t.slice(0, 36)}…` : t)}</text>`; });
  }
  const title = `${NameIn(e)} public holidays ${year}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}: calendar</title>
<desc id="d">${esc(`${n} public holidays in ${e.name} in ${year}: ${rows.map((r) => `${r.label}, ${r.names.join(' / ')}`).join('; ')}. Weekend: ${weekend}. Source: ${src.dataset}, ${obs.release} (MIT License).`)}</desc>
<style>
.bg{fill:#f8f6f1}.bar{fill:#0e5a63}.h1{font:700 40px Georgia,"DejaVu Serif",serif;fill:#1a1d21}.sub{font:400 19px ${FONT};fill:#4a4f57}
.mon{font:700 18px ${FONT};fill:#0e5a63}.dow{font:600 12px ${FONT};fill:#6f747c;text-anchor:middle}
.d{font:500 14px ${FONT};fill:#1a1d21;text-anchor:middle}.we{fill:#9a9ea5}.dh{fill:#fff;font-weight:700}.do{fill:#0e5a63;font-weight:700}
.hol{fill:#0e5a63}.obs{fill:none;stroke:#0e5a63;stroke-width:1.6}.nm{font:400 12.5px ${FONT};fill:#33373d}
.ft{font:400 14px ${FONT};fill:#6f747c}.brand{font:700 15px ${FONT};fill:#0e5a63}
</style>
<rect class="bg" width="${W}" height="${H}"/><rect class="bar" width="${W}" height="8"/>
<text class="h1" x="${MX}" y="62">${esc(title)}</text>
<text class="sub" x="${MX}" y="92">${n} public holidays. Holidays are filled; weekend days (${esc(weekend)}) are grey.</text>
${body}
<text class="ft" x="${MX}" y="${H - 22}">Dates: ${esc(obs.release ?? src.short_name)} (MIT License), checked ${esc(obs.retrieved_at ?? '')}. Image CC BY 4.0. diplomatica.io/holidays/${esc(id)}/${year}/</text>
<text class="brand" x="${W - MX}" y="${H - 22}" text-anchor="end">Diplomatica Factbook</text>
</svg>
`;
}

// ---- Airport maps ----------------------------------------------------------------
// A copy of the country's locator map with its listed airports drawn on it, using the
// map's saved projection (data/map-frames.json, scripts/media/build-map-frames.mjs).
let frames;
const frameOf = (id) => (frames ??= readJson('data/map-frames.json')).frames[id];
const rad = Math.PI / 180;
function projector({ center: [lon0, lat0], cx, cy, w }, W) {
  const s0 = Math.sin(lat0 * rad), c0 = Math.cos(lat0 * rad), k = W / w, h = w * (560 / 800);
  return (lon, lat) => {
    const l = (lon - lon0) * rad, p = lat * rad;
    const cosc = s0 * Math.sin(p) + c0 * Math.cos(p) * Math.cos(l);
    if (cosc < Math.cos(100 * rad)) return null;
    const kk = Math.sqrt(2 / (1 + cosc));
    const x = kk * Math.cos(p) * Math.sin(l), y = -kk * (c0 * Math.sin(p) - s0 * Math.cos(p) * Math.cos(l));
    return [(x - (cx - w / 2)) * k, (y - (cy - h / 2)) * k];
  };
}

export const airportImagePath = (id) => `/media/airports/airports-in-${id}.svg`;
// The airports that fall inside the map frame, with pixel positions. Airports under the
// world inset (bottom left) are left off.
function airportPoints(id) {
  const f = frameOf(id);
  if (!f || !fs.existsSync(path.join(ROOT, `public/media/maps/map-of-${id}.svg`))) return null;
  const proj = projector(f, 800);
  const p = placeAirports(id);
  const inset = [0, 560 - 83 - 24, 170 + 24, 560];
  const all = p.airports.map((a) => ({ a, xy: proj(a.lon, a.lat) }))
    .filter(({ xy }) => xy && xy[0] >= 6 && xy[0] <= 794 && xy[1] >= 6 && xy[1] <= 554 && !(xy[0] < inset[2] && xy[1] > inset[1]));
  // Big countries: only airports with scheduled flights, then only large and medium ones,
  // so the map stays readable.
  if (all.length <= 120) return Object.assign(all, { scope: 'all' });
  const sched = all.filter(({ a }) => a.scheduled || a.type === 'large');
  if (sched.length <= 250) return Object.assign(sched, { scope: 'scheduled' });
  return Object.assign(sched.filter(({ a }) => ['large', 'medium'].includes(a.type)), { scope: 'main' });
}
const SCOPE_EN = { all: '', scheduled: ' with scheduled flights', main: ' (large and medium airports with scheduled flights)' };
const airportImages = new Map();
export const airportImage = (id) => { if (!airportImages.has(id)) airportImages.set(id, makeAirportImage(id)); return airportImages.get(id); };
function makeAirportImage(id) {
  const pts = airportPoints(id);
  if (!pts?.length) return null;
  const e = getEntity(id);
  return {
    path: airportImagePath(id), width: 800, height: 560, count: pts.length, scope: pts.scope,
    name: `Map of airports in ${nameIn(e)}`,
    alt: `Map of ${nameIn(e)} showing ${pts.length} airport${pts.length === 1 ? '' : 's'}${SCOPE_EN[pts.scope]}, labelled with IATA codes. Large airports have bigger red dots.`,
    caption: `Airports in ${e.name}`,
    basedOn: ['https://ourairports.com/data/', 'https://www.naturalearthdata.com/'],
  };
}
export function airportMapSvg(id) {
  const e = getEntity(id);
  let svg = fs.readFileSync(path.join(ROOT, `public/media/maps/map-of-${id}.svg`), 'utf8');
  const pts = airportPoints(id).sort((x, y) => (y.a.type === 'large') - (x.a.type === 'large') || (y.a.scheduled - x.a.scheduled));
  const dense = pts.length > 150;
  // Keep labels off each other, off the capital's label and off the inset.
  const taken = [[0, 560 - 83 - 24, 194, 560]];
  const cap = svg.match(/<text class="capl" x="([\d.]+)" y="([\d.]+)" text-anchor="(start|end)">([^<]*)</);
  if (cap) { const x = +cap[1], y = +cap[2], len = cap[4].length * 8.5; taken.push(cap[3] === 'start' ? [x - 2, y - 15, x + len, y + 5] : [x - len, y - 15, x + 2, y + 5]); }
  const hit = (b) => taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  let dots = '', labels = '';
  for (const { a, xy: [x, y] } of pts) {
    const big = a.type === 'large';
    dots += `<circle class="${big ? 'ap apl' : 'ap'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? (dense ? 4.5 : 6) : dense ? 2.5 : 4}"><title>${esc(`${a.name}${a.iata ? ` (${a.iata})` : ''}`)}</title></circle>`;
    if (!a.iata || (dense && !big)) continue;
    const w = a.iata.length * 9 + 4;
    for (const [bx, anchor] of [[x + 8, 'start'], [x - 8, 'end']]) {
      const box = anchor === 'start' ? [bx, y - 9, bx + w, y + 7] : [bx - w, y - 9, bx, y + 7];
      if (box[2] > 798 || box[0] < 2 || hit(box)) continue;
      taken.push(box);
      labels += `<text class="apt" x="${bx.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="${anchor}">${esc(a.iata)}</text>`;
      break;
    }
  }
  const title = `Map of airports in ${nameIn(e)}: ${pts.length} airports${SCOPE_EN[pts.scope]}, large airports with bigger dots`;
  // Dots go under the capital's marker and label, and the world inset.
  const at = svg.includes('<circle class="cap"') ? '<circle class="cap"' : '<rect class="ibg"';
  svg = svg.replace(/<title id="t">[^<]*<\/title>/, `<title id="t">${esc(title)}</title>`)
    .replace('</style>', `.ap{fill:#e0a030;stroke:#1a1d21;stroke-width:${dense ? 0.6 : 1.2}}.apl{fill:#c0392b;stroke:#fff;stroke-width:1.8}.apc{font:400 11px ${FONT};fill:#6f747c}.apt{font:700 13px ${FONT};fill:#1a1d21;paint-order:stroke;stroke:#fff;stroke-width:3.5px;stroke-linejoin:round}
@media (prefers-color-scheme:dark){.ap{stroke:#ecebe6}.apl{stroke:#1a1d21}.apt{fill:#ecebe6;stroke:#1a1d21}}
</style>`)
    .replace(at, `<g>${dots}</g><g>${labels}</g>\n${at}`)
    .replace('</svg>', `<text class="apc" x="792" y="552" text-anchor="end">Airports: OurAirports. Map: Diplomatica, Natural Earth. CC BY 4.0</text>\n</svg>`);
  return svg;
}

// ---- World maps (continents, capitals) -------------------------------------------
// data/world-map.json is Natural Earth 1:110m in Equal Earth, fitted to 1000 wide from
// 180W to 180E and 85N to 60S (scripts/media/build-world-map.mjs). The same projection
// places capital cities on it.
let world;
const worldMap = () => (world ??= readJson('data/world-map.json'));
function equalEarth(lon, lat) {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  const t = Math.asin(M * Math.sin(lat * rad)), t2 = t * t, t6 = t2 * t2 * t2;
  return [(2 * Math.sqrt(3) * lon * rad * Math.cos(t)) / (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1)), t * (A4 * t6 * t2 + A3 * t6 + A2 * t2 + A1)];
}
const [ex0] = equalEarth(-180, 0), [ex1] = equalEarth(180, 0), [, eyTop] = equalEarth(0, 85);
const worldXY = (lon, lat) => { const k = 1000 / (ex1 - ex0), [x, y] = equalEarth(lon, lat); return [(x - ex0) * k, (eyTop - y) * k]; };

const worldSvg = ({ title, desc, fill, extra = '', credit }) => {
  const m = worldMap();
  const groups = new Map();
  for (const [id, d] of Object.entries(m.paths)) { const c = fill(id); groups.set(c, (groups.get(c) ?? '') + d); }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.width} ${m.height + 24}" width="${m.width}" height="${m.height + 24}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<style>.bg{fill:#f8f6f1}.c path{stroke:#f8f6f1;stroke-width:.5}.cr{font:400 11px ${FONT};fill:#6f747c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.c path{stroke:#121417}.cr{fill:#8e9399}}</style>
<rect class="bg" width="${m.width}" height="${m.height + 24}"/>
<g class="c">${[...groups].map(([c, d]) => `<path class="${c}" d="${d}"/>`).join('')}</g>
${extra}
<text class="cr" x="${m.width - 8}" y="${m.height + 16}" text-anchor="end">${esc(credit)}</text>
</svg>
`;
};
const LAND = '.lo{fill:#e3ded1}.hi{fill:#0e5a63}.mid{fill:#5aa9ae}@media (prefers-color-scheme:dark){.lo{fill:#2b3035}.hi{fill:#6cc3c9}.mid{fill:#3d7f84}}';

export const continentImagePath = (c) => `/media/maps/countries-in-${c}.svg`;
const CONTINENT_EN = { africa: 'Africa', asia: 'Asia', europe: 'Europe', 'north-america': 'North America', 'south-america': 'South America', oceania: 'Oceania', antarctica: 'Antarctica' };
export const continentIds = () => CONTINENTS.map((c) => c.id).filter((id) => continentGroups('en').find((g) => g.id === id)?.sovereign.length);
// alt is the English text; pages pass their own translated alt.
export function continentImage(c) {
  const g = continentGroups('en').find((x) => x.id === c);
  return {
    path: continentImagePath(c), width: 1000, height: worldMap().height + 24,
    name: `Map of the countries of ${CONTINENT_EN[c]}`,
    alt: `World map with the ${g.sovereign.length} countries of ${CONTINENT_EN[c]} highlighted.`,
    caption: `Countries of ${CONTINENT_EN[c]}`, basedOn: 'https://www.naturalearthdata.com/',
  };
}
export function continentMapSvg(c) {
  const g = continentGroups('en').find((x) => x.id === c);
  const sov = new Set(g.sovereign.map((r) => r.e.id)), other = new Set(g.other.map((r) => r.e.id));
  return worldSvg({
    title: `Countries of ${CONTINENT_EN[c]}`,
    desc: `World map highlighting the ${g.sovereign.length} countries of ${CONTINENT_EN[c]} (dark) and its territories (light): ${g.sovereign.map((r) => r.e.name).join(', ')}.`,
    fill: (id) => (sov.has(id) ? 'hi' : other.has(id) ? 'mid' : 'lo'),
    extra: `<style>${LAND}</style>`,
    credit: 'Map: Diplomatica, from Natural Earth (public domain). CC BY 4.0. diplomatica.io/countries-by-continent/',
  });
}

// Capital coordinates as the Factbook writes them: "35 41 N, 139 45 E".
const parseCoords = (s) => {
  const m = s?.match(/(\d+)\s+(\d+)\s*([NS])[,;]?\s+(\d+)\s+(\d+)\s*([EW])/);
  if (!m) return null;
  return [(+m[4] + m[5] / 60) * (m[6] === 'W' ? -1 : 1), (+m[1] + m[2] / 60) * (m[3] === 'S' ? -1 : 1)];
};
const capitalPoints = () => capitalRows('en', { sovereignOnly: true }).map((r) => ({ r, ll: parseCoords(r.coords) })).filter((x) => x.ll && x.ll[1] > -60);
export const CAPITALS_IMAGE_PATH = '/media/maps/world-capital-cities.svg';
export function capitalsImage() {
  const n = capitalPoints().length;
  return {
    path: CAPITALS_IMAGE_PATH, width: 1000, height: worldMap().height + 24, count: n,
    name: 'World map of capital cities',
    alt: `World map with the capital cities of ${n} countries marked as dots.`,
    caption: 'Capital cities of the world', basedOn: ['https://www.cia.gov/the-world-factbook/', 'https://www.naturalearthdata.com/'],
  };
}
export function capitalsMapSvg() {
  const pts = capitalPoints();
  const dots = pts.map(({ r, ll }) => { const [x, y] = worldXY(...ll); return `<circle class="cap" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"><title>${esc(`${r.capital}, ${r.e.name}`)}</title></circle>`; }).join('');
  return worldSvg({
    title: 'Capital cities of the world',
    desc: `World map with the capitals of ${pts.length} countries: ${pts.map(({ r }) => `${r.capital} (${r.e.name})`).join(', ')}.`,
    fill: () => 'lo',
    extra: `<style>${LAND}.cap{fill:#c0392b;stroke:#fff;stroke-width:.8}@media (prefers-color-scheme:dark){.cap{fill:#e67e6e;stroke:#121417}}</style><g>${dots}</g>`,
    credit: 'Capitals: CIA World Factbook final edition. Map: Diplomatica, from Natural Earth. CC BY 4.0',
  });
}
