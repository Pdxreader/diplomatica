// Shared look for every share card (1200x630 JPEG): the dark brand style from /brand/.
// Night to deep teal gradient, a dot-matrix world map from Natural Earth (public domain),
// a JetBrains Mono kicker, an Inter Display headline, one gold highlight, a small source
// line top right and the cream logo with the page address along the bottom.
// Used by build-cards, build-pair-cards, build-section-cards, build-finance-cards and
// build-chart-cards. Needs the Inter and JetBrains Mono fonts installed (they are in the
// cloud dev container); colors come from src/lib/brand.js.
import fs from 'node:fs';
import path from 'node:path';
import { COLOR, BRAND_GRADIENT, MARK_PATHS } from '../../src/lib/brand.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-map.json'), 'utf8'));

export const CARD_CSS = `*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:${BRAND_GRADIENT};color:${COLOR.cream};font-family:"Inter","DejaVu Sans",sans-serif;position:relative;overflow:hidden}
.kicker{font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-size:17px;letter-spacing:.3em;text-transform:uppercase;color:${COLOR.signalTeal};display:flex;align-items:center;gap:16px}
.kicker::before{content:"";width:34px;height:2px;background:${COLOR.signalTeal};flex:none}
h1{font-family:"Inter Display","Inter",sans-serif;font-weight:600;letter-spacing:-.025em;line-height:1.04}
h1 em{font-style:normal;color:${COLOR.gold}}
.sub{font-size:24px;line-height:1.4;color:#c9cdcf}
.src{position:absolute;right:64px;top:40px;font-family:"JetBrains Mono",monospace;font-size:13px;letter-spacing:.03em;color:#5f6b70;text-align:right}
.sig{position:absolute;left:64px;right:64px;bottom:40px;display:flex;align-items:center;justify-content:space-between}
.lock{display:flex;align-items:center;gap:12px;font-family:"Inter Display","Inter",sans-serif;font-weight:600;font-size:28px;letter-spacing:-.02em;color:${COLOR.cream}}
.lock svg{width:34px;height:34px}
.url{font-family:"JetBrains Mono",monospace;font-size:17px;letter-spacing:.12em;color:#8e9399}
.flagimg{border-radius:8px;box-shadow:0 0 0 1px rgba(248,246,241,.22)}
canvas.dots{position:absolute}`;

export const signature = (url) => `<div class="sig"><div class="lock"><svg viewBox="0 0 24 24" fill="none" stroke="${COLOR.cream}" stroke-width="1.6" stroke-linecap="round">${MARK_PATHS}</svg>Diplomatica</div><p class="url">${esc(url)}</p></div>`;
export const source = (text) => (text ? `<p class="src">${esc(text)}</p>` : '');
export const page = (body, css = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${CARD_CSS}${css}</style></head><body>${body}</body></html>`;
// Headline size that keeps long titles on two or three lines.
export const fit = (t, big = 72) => Math.round(t.length > 40 ? big * 0.62 : t.length > 30 ? big * 0.72 : t.length > 20 ? big * 0.84 : big);

// Dot-matrix world map drawn on a canvas. `hi` maps entity ids to a dot color (gold for
// the one highlight); `pins` get a gold glow marker at their middle.
export function dots({ left, top, width, height, step = 8, r = 1.7, hi = {}, pins = [], color = 'rgba(79,176,183,.55)' }) {
  const id = `c${Math.random().toString(36).slice(2, 8)}`;
  return `<canvas class="dots" id="${id}" width="${width}" height="${height}" style="left:${left}px;top:${top}px"></canvas>
<script>(() => {
  const M = ${JSON.stringify(MAP)}, hi = ${JSON.stringify(hi)}, pins = ${JSON.stringify(pins)};
  const cv = document.getElementById('${id}'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, step = ${step}, r = ${r};
  const s = Math.min(W / M.width, H / M.height), ox = (W - M.width * s) / 2, oy = (H - M.height * s) / 2, mx = new DOMMatrix([s, 0, 0, s, ox, oy]);
  const paths = Object.entries(M.paths).filter(([k]) => !k.includes('antarctic')).map(([k, d]) => { const p = new Path2D(); p.addPath(new Path2D(d), mx); return [k, p]; });
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
    const hit = paths.find(([, p]) => ctx.isPointInPath(p, x, y));
    if (!hit) continue;
    ctx.fillStyle = hi[hit[0]] || '${color}';
    ctx.beginPath(); ctx.arc(x, y, hi[hit[0]] ? r * 1.15 : r, 0, 7); ctx.fill();
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); document.body.appendChild(svg);
  for (const k of pins) {
    if (!M.paths[k]) continue;
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); el.setAttribute('d', M.paths[k]); svg.appendChild(el);
    const b = el.getBBox(), cx = ox + (b.x + b.width / 2) * s, cy = oy + (b.y + b.height / 2) * s;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 6); g.addColorStop(0, 'rgba(243,217,164,.5)'); g.addColorStop(1, 'rgba(243,217,164,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 6, 0, 7); ctx.fill();
    ctx.fillStyle = '${COLOR.gold}'; ctx.beginPath(); ctx.arc(cx, cy, r * 1.7, 0, 7); ctx.fill();
  }
  svg.remove();
})();</script>`;
}

// Recolors a locator map SVG (public/media/maps/) for the dark card: sea transparent over
// the gradient, neighbours dim teal, the country itself gold.
export const DARK_MAP_CSS = `.locmap .sea{fill:rgba(12,49,54,.35)!important}.locmap .land{fill:#17383d!important;stroke:#0e1518!important}
.locmap .self{fill:${COLOR.gold}!important;stroke:${COLOR.gold}!important}.locmap .lab{fill:#7d969a!important}
.locmap .cap{fill:${COLOR.night}!important;stroke:${COLOR.cream}!important}.locmap .capl{fill:${COLOR.cream}!important;stroke:${COLOR.night}!important}
.locmap .ibg{fill:${COLOR.night}!important;stroke:#26373a!important}.locmap .iw{fill:#2c4a4f!important}.locmap .is{fill:${COLOR.gold}!important}.locmap .ip{stroke:${COLOR.gold}!important}.locmap .ring{stroke:${COLOR.gold}!important}`;
// The map file inlined (its own <style> keeps class names; our !important rules win).
export function inlineMap(publicPath, cls = 'locmap', fit = 'xMidYMid slice') {
  const svg = fs.readFileSync(path.join(ROOT, 'public', publicPath), 'utf8')
    .replace(/<\?xml[^>]*>/, '');
  return svg.replace('<svg ', `<svg class="${cls}" preserveAspectRatio="${fit}" `);
}
