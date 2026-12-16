// Share cards (Open Graph / Twitter, 1200x630 JPEG) for every country with a
// locator map: the map on the left, flag and name on the right. Built from our own
// map and the MIT flag only, so the card can be reused under CC BY 4.0 like the map.
// Photos are left out on purpose: a CC BY-SA photo would make the card share-alike.
//
//   node scripts/media/build-cards.mjs            (every country with a map)
//   node scripts/media/build-cards.mjs japan      (only these)
//
// Needs Playwright with Chromium (installed in the cloud dev container, not a
// project dependency). Writes public/media/cards/<id>-country-facts.jpg and a
// "card" row per country in data/media.json.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { nameIn } from '../../src/lib/data.js';
import { esc as escape, page as themePage, signature, source, inlineMap, DARK_MAP_CSS } from './card-theme.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const entities = read('data/entities.json');
const manifest = read('data/media.json');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : entities.map((e) => e.id);
const OUT = path.join(ROOT, 'public/media/cards');
fs.mkdirSync(OUT, { recursive: true });

// Dark brand style (scripts/media/card-theme.mjs): the locator map on the left with the
// country in gold, kicker, flag, name and region on the right.
const page = (e, mapPath, flag) => {
  const fs0 = e.name.length > 24 ? 40 : e.name.length > 16 ? 48 : e.name.length > 10 ? 58 : 70;
  return themePage(`<div class="mapwrap">${inlineMap(mapPath, 'locmap', 'xMidYMid meet')}</div>
${source('Map: Natural Earth (public domain) · CC BY 4.0')}
<div class="side"><p class="kicker">Country facts</p>
${flag ? `<img class="flag flagimg" src="file://${flag}">` : ''}
<h1 style="font-size:${fs0}px">${esc(e.name)}</h1>
<p class="sub">${esc([e.region, e.capital && e.kind === 'sovereign' ? `Capital: ${e.capital}` : null].filter(Boolean).join(' · '))}</p></div>
${signature('diplomatica.io')}`, `${DARK_MAP_CSS}
.mapwrap{position:absolute;left:0;top:0;width:690px;height:630px;-webkit-mask-image:linear-gradient(90deg,#000 82%,transparent 100%),linear-gradient(0deg,transparent 0,#000 18%);-webkit-mask-composite:source-in;mask-composite:intersect}
.mapwrap svg{width:100%;height:100%;display:block}
.side{position:absolute;left:700px;right:64px;top:96px}
.flag{display:block;height:72px;width:auto;margin:30px 0 26px}
h1{margin:0 0 14px}
.sub{font-size:22px}
.sig{left:700px}`);
};

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
let n = 0;
for (const id of ids) {
  const e = entities.find((x) => x.id === id);
  const map = manifest.find((m) => m.entity_id === id && m.kind === 'locator_map');
  if (!e || !map) continue;
  const flag = manifest.find((m) => m.entity_id === id && m.kind === 'flag');
  const html = path.join(OUT, '.card.html');
  fs.writeFileSync(html, page(e, map.path, flag && path.join(ROOT, 'public', flag.path)));
  await tab.goto('file://' + html);
  await tab.evaluate(() => document.fonts.ready);
  await tab.waitForTimeout(80);
  const name = `${id}-country-facts.jpg`;
  await tab.screenshot({ path: path.join(OUT, name), type: 'jpeg', quality: 82 });
  for (let i = manifest.length - 1; i >= 0; i--) if (manifest[i].entity_id === id && manifest[i].kind === 'card') manifest.splice(i, 1);
  manifest.push({
    entity_id: id, kind: 'card', path: `/media/cards/${name}`, width: 1200, height: 630,
    alt: `${e.name} on the Diplomatica Factbook: map${flag ? ' and flag' : ''}`,
    creator: 'Diplomatica', source_url: 'https://www.naturalearthdata.com/', based_on: 'Diplomatica locator map (Natural Earth) and flag-icons (MIT)',
    license_id: 'cc-by-4.0', retrieved: new Date().toISOString().slice(0, 10),
  });
  n++;
}
fs.rmSync(path.join(OUT, '.card.html'), { force: true });
await browser.close();
manifest.sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.kind.localeCompare(b.kind));
fs.writeFileSync(path.join(ROOT, 'data/media.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`cards: ${n} written`);
