// World maps for the crops and food trade pages, drawn at build time from the USDA data
// (src/lib/food.js) and Natural Earth borders, so they change when the data refreshes:
//   /media/food/{crop}-production-by-country-map.svg   one per crop page
//   /media/food/world-largest-crop-by-country-map.svg  the /food/ hub
// Diplomatica's own work under CC BY 4.0 (see /image-credits/#drawn).
import { worldMap } from './charts.js';
import { COMMODITIES, cropSlug, cropTable, foodYear, inEu } from './food.js';
import { getEntities } from './data.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const SEQ = ['#e4f0d8', '#b9d99a', '#7fb04a', '#4a8a2a', '#245a14'];
const EU = '#c9a227';
const CAT = ['#7fb04a', '#e0a030', '#0e5a63', '#c0392b', '#6a5acd', '#5aa9ae', '#a0522d', '#d0607a'];
const short = (n) => (n >= 1e6 ? `${Math.round(n / 1e5) / 10} million t` : n >= 1e3 ? `${Math.round(n / 1e3)} thousand t` : `${Math.round(n)} t`);
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export const cropImagePath = (cid) => `/media/food/${cropSlug(cid)}-production-by-country-map.svg`;
export const HUB_IMAGE_PATH = '/media/food/world-largest-crop-by-country-map.svg';
const LEGEND_ROWS = 2;
const size = () => ({ width: 1000, height: worldMap().height + 24 + 30 * LEGEND_ROWS });

// Five classes with roughly equal numbers of producers in each.
function cropModel(cid) {
  const t = cropTable(cid, 'production');
  const rows = t.rows;
  const vals = rows.map((r) => r.value).sort((a, b) => a - b);
  const cuts = [1, 2, 3, 4].map((i) => vals[Math.floor((i * vals.length) / 5)] ?? Infinity);
  const cls = (v) => cuts.filter((c) => v >= c).length;
  const fill = new Map(rows.map((r) => [r.entity.id, `s${cls(r.value)}`]));
  const euRow = rows.find((r) => r.entity.id === 'european-union');
  if (euRow) for (const e of getEntities()) if (inEu(e.id) && !fill.has(e.id)) fill.set(e.id, 'eu');
  const bounds = [vals[0], ...cuts, vals[vals.length - 1]];
  const legend = SEQ.map((c, i) => ({ color: c, text: i === 4 ? `${short(bounds[4])} and more` : `${short(bounds[i])} to ${short(bounds[i + 1])}` }));
  if (euRow) legend.push({ color: EU, text: 'EU members (counted together)' });
  return { t, fill, legend, top: rows.slice(0, 3).map((r) => r.entity.name) };
}

export function cropImage(cid) {
  const c = COMMODITIES.find((x) => x.id === cid);
  const m = cropModel(cid), year = foodYear();
  return {
    ...size(), path: cropImagePath(cid),
    name: `World map of ${lc(c.label)} production by country, ${year}`,
    alt: `World map of ${lc(c.label)} production by country in marketing year ${year}, shaded in five groups from lowest to highest. The biggest producers are ${m.top.join(', ')}.`,
    caption: `${c.label} production by country, ${year}`,
    basedOn: ['https://apps.fas.usda.gov/psdonline/', 'https://www.naturalearthdata.com/'],
  };
}

function svg(img, fillOf, legend, credit) {
  const wm = worldMap();
  const groups = new Map();
  for (const [id, d] of Object.entries(wm.paths)) { const c = fillOf(id) ?? 'lo'; groups.set(c, (groups.get(c) ?? '') + d); }
  const y0 = wm.height + 6;
  const lg = legend.map((l, i) => {
    const x = 12 + (i % 4) * 245, y = y0 + Math.floor(i / 4) * 30;
    return `<rect x="${x}" y="${y}" width="16" height="16" rx="3" fill="${l.color}"/><text class="lg" x="${x + 24}" y="${y + 13}">${esc(l.text.length > 32 ? `${l.text.slice(0, 30)}…` : l.text)}</text>`;
  }).join('');
  const css = [...SEQ.map((c, i) => `.s${i}{fill:${c}}`), ...CAT.map((c, i) => `.c${i}{fill:${c}}`), `.eu{fill:${EU}}`, '.ot{fill:#cfc8b8}', '.lo{fill:#ece8de}'].join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${img.width} ${img.height}" width="${img.width}" height="${img.height}" role="img" aria-labelledby="t d">
<title id="t">${esc(img.name)}</title>
<desc id="d">${esc(img.alt)}</desc>
<style>.bg{fill:#f8f6f1}.c path{stroke:#f8f6f1;stroke-width:.5}${css}.lg{font:400 13px ${FONT};fill:#33373d}.cr{font:400 11px ${FONT};fill:#6f747c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.c path{stroke:#121417}.lo{fill:#2b3035}.ot{fill:#4a4f57}.lg{fill:#ecebe6}.cr{fill:#8e9399}}</style>
<rect class="bg" width="${img.width}" height="${img.height}"/>
<g class="c">${[...groups].map(([c, d]) => `<path class="${c}" d="${d}"/>`).join('')}</g>
${lg}
<text class="cr" x="${img.width - 8}" y="${img.height - 8}" text-anchor="end">${esc(credit)}</text>
</svg>
`;
}

export function cropMapSvg(cid) {
  const m = cropModel(cid), img = cropImage(cid);
  return svg(img, (id) => m.fill.get(id), m.legend, `Data: USDA FAS PSD database (CC BY 4.0), marketing year ${foodYear()}, diplomatica.io/food/${cropSlug(cid)}/. Map: Diplomatica, Natural Earth. CC BY 4.0`);
}

// Hub: each place coloured by the crop (not meat) it produces most of, by weight.
const CROP_IDS = COMMODITIES.filter((c) => c.group !== 'meat').map((c) => c.id);
function hubModel() {
  const best = new Map();
  for (const cid of CROP_IDS) for (const r of cropTable(cid, 'production').rows) {
    const cur = best.get(r.entity.id);
    if (!cur || r.value > cur.value) best.set(r.entity.id, { cid, value: r.value });
  }
  const eu = best.get('european-union');
  if (eu) for (const e of getEntities()) if (inEu(e.id) && !best.has(e.id)) best.set(e.id, eu);
  const count = new Map();
  for (const b of best.values()) count.set(b.cid, (count.get(b.cid) ?? 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([cid]) => cid);
  const fill = new Map([...best].map(([id, b]) => [id, top.includes(b.cid) ? `c${top.indexOf(b.cid)}` : 'ot']));
  const label = (cid) => COMMODITIES.find((c) => c.id === cid).label;
  const legend = [...top.map((cid, i) => ({ color: CAT[i], text: label(cid), cid })), { color: '#cfc8b8', text: 'Another crop' }];
  return { fill, legend, top };
}
export function hubImage() {
  const year = foodYear(), m = hubModel();
  return {
    ...size(), path: HUB_IMAGE_PATH,
    name: `World map of each country's largest crop, ${year}`,
    alt: `World map coloring each country by the crop it produces the most of, by weight, in marketing year ${year} (USDA estimates): ${m.legend.slice(0, -1).map((l) => lc(l.text)).join(', ')} or another crop. European Union members are shown together.`,
    caption: `Largest crop by weight in each country, ${year}`,
    basedOn: ['https://apps.fas.usda.gov/psdonline/', 'https://www.naturalearthdata.com/'],
    legend: m.legend,
  };
}
export function hubMapSvg() {
  const m = hubModel(), img = hubImage();
  return svg(img, (id) => m.fill.get(id), m.legend, `Data: USDA FAS PSD database (CC BY 4.0), marketing year ${foodYear()}, diplomatica.io/food/. Map: Diplomatica, Natural Earth. CC BY 4.0`);
}
export const foodImagePaths = () => [HUB_IMAGE_PATH, ...COMMODITIES.map((c) => cropImagePath(c.id))];
