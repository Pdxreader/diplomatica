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

const page = (e, map, flag) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;display:grid;grid-template-columns:800px 400px;background:#f8f6f1;font-family:"DejaVu Sans",Arial,sans-serif;color:#1a1d21}
.map{width:800px;height:630px;object-fit:contain;display:block;background:#dfe9ea}
.side{padding:48px 36px;display:flex;flex-direction:column;justify-content:space-between;border-left:6px solid #0e5a63}
.flag{width:120px;height:auto;border-radius:6px;box-shadow:0 0 0 1px #e3ded2}
h1{font-family:"DejaVu Serif",Georgia,serif;font-size:${e.name.length > 24 ? 34 : e.name.length > 16 ? 40 : e.name.length > 10 ? 46 : 56}px;line-height:1.08;margin:28px 0 14px}
.sub{font-size:21px;color:#4a4f57;line-height:1.35}
.brand{font-size:20px;color:#0e5a63;font-weight:700}.brand span{color:#6f747c;font-weight:400}
</style></head><body>
<img class="map" src="file://${map}">
<div class="side"><div>${flag ? `<img class="flag" src="file://${flag}">` : ''}
<h1>${esc(e.name)}</h1><p class="sub">${esc([e.region, e.capital && e.kind === 'sovereign' ? `Capital: ${e.capital}` : null].filter(Boolean).join(' · '))}</p></div>
<p class="brand">Diplomatica Factbook<br><span>Cited facts on ${esc(nameIn(e))}</span></p></div>
</body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
let n = 0;
for (const id of ids) {
  const e = entities.find((x) => x.id === id);
  const map = manifest.find((m) => m.entity_id === id && m.kind === 'locator_map');
  if (!e || !map) continue;
  const flag = manifest.find((m) => m.entity_id === id && m.kind === 'flag');
  const html = path.join(OUT, '.card.html');
  fs.writeFileSync(html, page(e, path.join(ROOT, 'public', map.path), flag && path.join(ROOT, 'public', flag.path)));
  await tab.goto('file://' + html);
  await tab.waitForTimeout(150);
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
