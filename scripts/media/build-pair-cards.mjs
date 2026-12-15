// Share cards (1200x630 JPEG) for each curated country-vs-country page: both locator
// maps side by side with the flags and names underneath. No figures on the card, so it
// never shows a number without its source and year. Built from our own maps (Natural
// Earth, public domain) and the MIT flags, so the card is CC BY 4.0 like the maps.
// Used as the page's og:image, which is what Substack and other newsletter tools show
// when a writer pastes the link, and offered as a download for newsletters.
//
//   NODE_PATH=$(npm root -g) node scripts/media/build-pair-cards.mjs           (every pair)
//   NODE_PATH=$(npm root -g) node scripts/media/build-pair-cards.mjs japan-vs-south-korea
//
// Needs Playwright with Chromium (cloud dev container), like build-cards.mjs.
// Writes public/media/cards/compare/<slug>.jpg. Rerun when pairs or maps change.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { getPairs } from '../../src/lib/versus.js';
import { getMedia } from '../../src/lib/data.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const only = process.argv.slice(2);
const pairs = getPairs().filter((p) => !only.length || only.includes(p.slug));
const OUT = path.join(ROOT, 'public/media/cards/compare');
fs.mkdirSync(OUT, { recursive: true });
const file = (p) => (p ? `file://${path.join(ROOT, 'public', p)}` : '');

const side = (e) => {
  const m = getMedia(e.id);
  return `<div class="half"><div class="mapbox">${m.locator_map ? `<img class="map" src="${file(m.locator_map.path)}">` : ''}</div>
<div class="who">${m.flag ? `<img class="flag" src="${file(m.flag.path)}">` : ''}<span class="name" style="font-size:${e.name.length > 22 ? 28 : e.name.length > 14 ? 34 : 40}px">${esc(e.name)}</span></div></div>`;
};
const page = (p) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#f8f6f1;font-family:"DejaVu Sans",Arial,sans-serif;color:#1a1d21;display:flex;flex-direction:column}
.row{display:grid;grid-template-columns:1fr 1fr;gap:6px;flex:1;background:#0e5a63}
.half{background:#f8f6f1;display:flex;flex-direction:column}
.mapbox{height:470px;background:#dfe9ea;overflow:hidden}
.map{width:100%;height:100%;object-fit:cover;display:block}
.who{display:flex;align-items:center;gap:16px;padding:18px 28px}
.flag{height:44px;width:auto;border-radius:4px;box-shadow:0 0 0 1px #e3ded2}
.name{font-family:"DejaVu Serif",Georgia,serif;font-weight:700;line-height:1.1}
.vs{position:absolute;left:600px;top:220px;transform:translate(-50%,-50%);width:76px;height:76px;border-radius:50%;background:#0e5a63;color:#fff;font:700 26px "DejaVu Sans",Arial,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 6px #f8f6f1}
.foot{height:54px;display:flex;align-items:center;justify-content:space-between;padding:0 28px;border-top:1px solid #e3ded2;font-size:19px}
.foot span{color:#6f747c}.foot .brand{color:#0e5a63;font-weight:700}
</style></head><body>
<div class="row">${side(p.a)}${side(p.b)}</div><div class="vs">VS</div>
<div class="foot"><span class="brand">Diplomatica Factbook</span><span>Cited figures compared side by side</span></div>
</body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const html = path.join(OUT, '.card.html');
for (const p of pairs) {
  fs.writeFileSync(html, page(p));
  await tab.goto('file://' + html);
  await tab.waitForTimeout(120);
  await tab.screenshot({ path: path.join(OUT, `${p.slug}.jpg`), type: 'jpeg', quality: 80 });
}
fs.rmSync(html, { force: true });
await browser.close();
console.log(`pair cards: ${pairs.length} written to public/media/cards/compare/`);
