// Brand kit for /brand/: logo SVGs and PNGs, the X header, the page's share card and a
// zip of everything. The style follows the X (@DiplomaticaIO) images: deep teal to night
// gradient, a dot-matrix world map from Natural Earth (public domain), Inter Display
// headlines, JetBrains Mono labels and gold highlights. All our own work, CC BY 4.0
// (the name and logo are trademarks; see the page's terms).
//
//   python3 scripts/media/brand-fonts.py   (only when the wordmark or fonts change)
//   node scripts/media/build-brand-kit.mjs
//
// Run from the repo root. Needs Playwright with Chromium, the Inter and JetBrains Mono
// fonts installed, and the `zip` command. Writes public/brand/* and
// public/media/cards/brand.jpg.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { COLOR, COLORS, MARK_PATHS, LOGO_FILES, BRAND_GRADIENT, KIT_ZIP, X_HEADER, BRAND_CARD, hexToRgb } from '../../src/lib/brand.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const PUB = path.join(ROOT, 'public');
const OUT = path.join(PUB, 'brand');
fs.mkdirSync(OUT, { recursive: true });
const wm = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/brand-wordmark.json'), 'utf8'));
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-map.json'), 'utf8'));

// ---- Logo SVGs -------------------------------------------------------------------
// The globe mark: circle r10 with a 1.6 stroke on a 24 grid, so its outer radius is 10.8.
const markSvg = (color, size = 512) => {
  const k = (size / 2 - size * 0.04) / 10.8;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Diplomatica"><title>Diplomatica</title><g transform="translate(${size / 2} ${size / 2}) scale(${k.toFixed(4)}) translate(-12 -12)" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round">${MARK_PATHS}</g></svg>\n`;
};
const squareSvg = (bg, fg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000" role="img" aria-label="Diplomatica"><title>Diplomatica</title><rect width="1000" height="1000" fill="${bg}"/><g transform="translate(500 500) scale(25) translate(-12 -12)" fill="none" stroke="${fg}" stroke-width="1.7" stroke-linecap="round">${MARK_PATHS}</g></svg>\n`;
// Horizontal lockup: mark diameter = 1.45 x cap height, gap = 0.5 x mark, centered on
// the cap height. viewBox 1200 x 240 with the clear space (half the mark) built in.
const lockupSvg = (markColor, textColor) => {
  const H = 240, cap = 92, D = cap * 1.45, gap = D * 0.5;
  const s = cap / wm.capHeight;
  const textW = wm.advance * s;
  const total = D + gap + textW;
  const W = 1200, x0 = (W - total) / 2, base = H / 2 + cap / 2, cy = H / 2;
  const k = (D / 2) / 10.8;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Diplomatica"><title>Diplomatica</title><g transform="translate(${(x0 + D / 2).toFixed(2)} ${cy}) scale(${k.toFixed(4)}) translate(-12 -12)" fill="none" stroke="${markColor}" stroke-width="1.6" stroke-linecap="round">${MARK_PATHS}</g><path transform="translate(${(x0 + D + gap).toFixed(2)} ${base}) scale(${s.toFixed(5)})" fill="${textColor}" d="${wm.d}"/></svg>\n`;
};
const svgs = {
  'horizontal-light': lockupSvg(COLOR.siteTeal, COLOR.ink),
  'horizontal-dark': lockupSvg(COLOR.cream, COLOR.cream),
  'mark-teal': markSvg(COLOR.siteTeal),
  'mark-cream': markSvg(COLOR.cream),
  'square-teal': squareSvg(COLOR.deepTeal, COLOR.cream),
  'square-charcoal': squareSvg(COLOR.charcoal, COLOR.cream),
};
for (const f of LOGO_FILES) fs.writeFileSync(path.join(OUT, `${f.file}.svg`), svgs[f.id]);

// Site icons: cream globe on a deep teal rounded square, like the X profile picture.
// favicon.svg (browsers), icon-512.png (feeds, MCP, OpenAPI, Organization logo) and
// apple-touch-icon.png (180 px, iOS home screen, which adds its own rounded corners).
const iconSvg = (radius) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${COLOR.deepTeal}"/><g transform="translate(32 32) scale(2.05) translate(-12 -12)" fill="none" stroke="${COLOR.cream}" stroke-width="1.9" stroke-linecap="round">${MARK_PATHS}</g></svg>\n`;
fs.writeFileSync(path.join(PUB, 'favicon.svg'), iconSvg(14));

// ---- Dot-matrix world map (drawn in the page with canvas) -------------------------
const PINS = ['united-states', 'brazil', 'morocco', 'nigeria', 'egypt', 'democratic-republic-of-the-congo', 'india', 'japan', 'australia', 'germany'];
const dotMapScript = `
function dotMap(canvas, { step, r, color, pins, pinColor }) {
  const M = window.__MAP, ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, s = Math.min(W / M.width, H / M.height);
  const ox = (W - M.width * s) / 2, oy = (H - M.height * s) / 2;
  const paths = {};
  for (const [id, d] of Object.entries(M.paths)) {
    if (id.includes('antarctic')) continue;
    const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix([s, 0, 0, s, ox, oy])); paths[id] = p;
  }
  const all = Object.values(paths);
  ctx.fillStyle = color;
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
    if (all.some((p) => ctx.isPointInPath(p, x, y))) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); document.body.appendChild(svg);
  for (const id of pins) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); el.setAttribute('d', M.paths[id]); svg.appendChild(el);
    const b = el.getBBox(); let cx = ox + (b.x + b.width / 2) * s, cy = oy + (b.y + b.height / 2) * s;
    cx = Math.round((cx - step / 2) / step) * step + step / 2; cy = Math.round((cy - step / 2) / step) * step + step / 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 5);
    g.addColorStop(0, 'rgba(243,217,164,.45)'); g.addColorStop(1, 'rgba(243,217,164,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pinColor; ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  svg.remove();
}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const BASE_CSS = `*{box-sizing:border-box;margin:0}
body{background:${BRAND_GRADIENT};color:${COLOR.cream};font-family:"Inter","DejaVu Sans",sans-serif;position:relative;overflow:hidden}
.kicker{font-family:"JetBrains Mono",monospace;color:${COLOR.signalTeal};text-transform:uppercase;display:flex;align-items:center}
.kicker::before{content:"";display:inline-block;height:2px;background:${COLOR.signalTeal};margin-right:.9em}
h1{font-family:"Inter Display","Inter",sans-serif;font-weight:600;letter-spacing:-.025em;line-height:1.02}
h1 em{font-style:normal;color:${COLOR.gold}}
.mono{font-family:"JetBrains Mono",monospace}
canvas{position:absolute}`;

const cardHtml = () => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}
body{width:1200px;height:630px}
canvas{right:-10px;top:110px;opacity:.95}
.wrap{position:absolute;inset:0;padding:70px 72px 56px;display:flex;flex-direction:column}
.kicker{font-size:17px;letter-spacing:.32em}.kicker::before{width:34px}
h1{font-size:84px;margin:22px 0 22px;max-width:640px}
.sub{font-size:25px;line-height:1.4;color:#c9cdcf;max-width:520px}
.sw{display:flex;gap:10px;margin-top:34px}.sw i{width:46px;height:46px;border-radius:10px;border:1px solid rgba(248,246,241,.18)}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center}
.lock{display:flex;align-items:center;gap:12px;font-family:"Inter Display";font-weight:600;font-size:30px;letter-spacing:-.02em}
.lock svg{width:38px;height:38px}
.url{font-size:19px;letter-spacing:.18em;color:#8e9399}
.src{position:absolute;right:72px;top:62px;font-size:14px;letter-spacing:.04em;color:#5f6b70}</style></head><body>
<canvas id="c" width="700" height="350"></canvas>
<p class="src mono">Natural Earth (public domain) · CC BY 4.0</p>
<div class="wrap"><p class="kicker">Brand guide · Press kit</p><h1>Diplomatica<br><em>Brand Guide</em></h1>
<p class="sub">Logo, colors, type and voice for the open world factbook.</p>
<div class="sw">${[COLOR.deepTeal, COLOR.night, COLOR.signalTeal, COLOR.gold, COLOR.cream].map((c) => `<i style="background:${c}"></i>`).join('')}</div>
<div class="foot"><div class="lock"><svg viewBox="0 0 24 24" fill="none" stroke="${COLOR.cream}" stroke-width="1.6" stroke-linecap="round">${MARK_PATHS}</svg>Diplomatica</div><p class="url mono">diplomatica.io/brand</p></div></div>
<script>window.__MAP=${JSON.stringify(map)};${dotMapScript};dotMap(document.getElementById('c'),{step:8,r:1.7,color:'rgba(79,176,183,.6)',pins:${JSON.stringify(PINS.slice(0, 8))},pinColor:'${COLOR.gold}'});</script></body></html>`;

const browser = await chromium.launch();
try {
  // PNG versions of the logos (2x for the mark files, so 1024 px).
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const f of LOGO_FILES) {
    const scale = f.id.startsWith('mark') ? 2 : 1;
    const p2 = await browser.newPage({ viewport: { width: f.w, height: f.h }, deviceScaleFactor: scale });
    await p2.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:${f.w}px;height:${f.h}px}</style></head><body>${svgs[f.id]}</body></html>`);
    await p2.screenshot({ path: path.join(OUT, `${f.file}.png`), omitBackground: true });
    await p2.close();
  }
  for (const [file, size, radius] of [['icon-512.png', 512, 14], ['apple-touch-icon.png', 180, 0]]) {
    const p3 = await browser.newPage({ viewport: { width: size, height: size } });
    await p3.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${iconSvg(radius)}</body></html>`);
    await p3.screenshot({ path: path.join(PUB, file), omitBackground: true });
    await p3.close();
  }
  // Share card for /brand/.
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(cardHtml(), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(PUB, BRAND_CARD.path.slice(1)), type: 'jpeg', quality: 88 });
  await page.close();
} finally {
  await browser.close();
}

// X header: the approved December 2026 header (project files, social-profile v2) is
// kept as is; copy it from scripts/media/brand-src/ when it changes.
const headerSrc = path.join(ROOT, 'scripts/media/brand-src/diplomatica-x-header-1500x500.png');
if (fs.existsSync(headerSrc)) {
  execFileSync('python3', ['-I', '-c', `from PIL import Image\nim=Image.open(${JSON.stringify(headerSrc)}).convert('RGB')\nim.save(${JSON.stringify(path.join(PUB, X_HEADER.path.slice(1)))}, quality=86, optimize=True, progressive=True)`]);
}

// Colors as a plain list for designers.
const colorsTxt = ['Diplomatica brand colors (https://diplomatica.io/brand/)', '', ...COLORS.map((c) => `${c.key.padEnd(11)} ${c.hex}  rgb(${hexToRgb(c.hex).join(', ')})`), '',
  'Fonts: Inter Display SemiBold (headlines, wordmark), Inter (text), JetBrains Mono (labels, sources). SIL Open Font License 1.1.', ''].join('\n');
fs.writeFileSync(path.join(OUT, 'diplomatica-brand-colors.txt'), colorsTxt);

// Zip: logos, header, colors, fonts and their license.
const zipPath = path.join(PUB, KIT_ZIP.slice(1));
fs.rmSync(zipPath, { force: true });
const files = [
  ...LOGO_FILES.flatMap((f) => [`brand/${f.file}.svg`, `brand/${f.file}.png`]),
  X_HEADER.path.slice(1), 'brand/diplomatica-brand-colors.txt',
  'fonts/inter-display-semibold.woff2', 'fonts/inter-regular.woff2', 'fonts/inter-semibold.woff2', 'fonts/jetbrains-mono-regular.woff2', 'fonts/OFL.txt',
].filter((f) => fs.existsSync(path.join(PUB, f)));
execFileSync('zip', ['-q', '-X', zipPath, ...files], { cwd: PUB });
console.log(`brand kit: ${files.length} files, ${(fs.statSync(zipPath).size / 1024).toFixed(0)} KB`);
