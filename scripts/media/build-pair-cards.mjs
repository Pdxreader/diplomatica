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
import { esc, page as themePage, signature, source, inlineMap, DARK_MAP_CSS } from './card-theme.mjs';
import { COLOR } from '../../src/lib/brand.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const only = process.argv.slice(2);
const pairs = getPairs().filter((p) => !only.length || only.includes(p.slug));
const OUT = path.join(ROOT, 'public/media/cards/compare');
fs.mkdirSync(OUT, { recursive: true });
const file = (p) => (p ? `file://${path.join(ROOT, 'public', p)}` : '');

// Dark brand style (scripts/media/card-theme.mjs): both locator maps side by side with
// each country in gold, flags and names underneath, a "vs" disc between them.
const side = (e) => {
  const m = getMedia(e.id);
  return `<div class="half"><div class="mapbox">${m.locator_map ? inlineMap(m.locator_map.path) : ''}</div>
<div class="who">${m.flag ? `<img class="flag flagimg" src="${file(m.flag.path)}">` : ''}<span class="name" style="font-size:${e.name.length > 22 ? 30 : e.name.length > 14 ? 36 : 44}px">${esc(e.name)}</span></div></div>`;
};
const page = (p) => themePage(`<p class="kicker top">Compare · country vs country</p>${source('Maps: Natural Earth (public domain) · CC BY 4.0')}
<div class="row">${side(p.a)}${side(p.b)}</div><div class="vs">vs</div>
${signature(p.slug.length > 34 ? "diplomatica.io/compare" : `diplomatica.io/compare/${p.slug}`)}`, `${DARK_MAP_CSS}
.top{position:absolute;left:64px;top:40px}
.row{position:absolute;left:64px;right:64px;top:84px;display:grid;grid-template-columns:1fr 1fr;gap:28px}
.mapbox{height:330px;border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px rgba(248,246,241,.10)}
.mapbox svg{width:100%;height:100%;display:block}
.who{display:flex;align-items:center;gap:16px;padding:20px 4px 0}
.flag{height:46px;width:auto}
.name{font-family:"Inter Display","Inter",sans-serif;font-weight:600;letter-spacing:-.02em;line-height:1.05}
.vs{position:absolute;left:600px;top:249px;transform:translate(-50%,-50%);width:72px;height:72px;border-radius:50%;background:${COLOR.night};color:${COLOR.gold};font:600 28px "Inter Display","Inter",sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px ${COLOR.gold}}
.sig .url{font-size:15px;letter-spacing:.06em}`);

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const html = path.join(OUT, '.card.html');
for (const p of pairs) {
  fs.writeFileSync(html, page(p));
  await tab.goto('file://' + html);
  await tab.evaluate(() => document.fonts.ready);
  await tab.waitForTimeout(60);
  await tab.screenshot({ path: path.join(OUT, `${p.slug}.jpg`), type: 'jpeg', quality: 80 });
}
fs.rmSync(html, { force: true });
await browser.close();
console.log(`pair cards: ${pairs.length} written to public/media/cards/compare/`);
