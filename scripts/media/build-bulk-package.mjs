// Package art for the planned bulk data license (/bulk-data-license/): a product box for
// the "Diplomatica Country Data Pack" with the file types it ships as, drawn in the dark
// brand style (scripts/media/card-theme.mjs). Our own work plus a Natural Earth dot map
// (public domain), so it is CC BY 4.0 like the other cards. No figures: it is a static
// image and counts would go stale (the page shows the live counts).
//
//   node scripts/media/build-bulk-package.mjs
//
// Writes:
//   public/media/bulk/diplomatica-country-data-pack-box.webp      (1200x800, page hero)
//   public/media/bulk/diplomatica-country-data-pack-box-600.webp  (600x400, srcset)
//   public/media/cards/bulk-data-license.jpg                      (1200x630 share card)
// Needs Playwright with Chromium, sharp, and the Inter and JetBrains Mono fonts.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { page as themePage, signature, dots, esc } from './card-theme.mjs';
import { COLOR, MARK_PATHS } from '../../src/lib/brand.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sharp = require('sharp');
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'public/media/bulk');
fs.mkdirSync(OUT, { recursive: true });

const mark = (size, color = COLOR.cream, w = 1.6) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round">${MARK_PATHS}</svg>`;
const FILES = [
  ['CSV', 'observations.csv'], ['PARQUET', 'observations.parquet'], ['JSONL', 'observations.jsonl'],
  ['DIFF', 'changes-since-last.csv'], ['CAL', 'business-days.parquet'], ['LIC', 'LICENSES.md'],
];

// The box: CSS 3D faces. W wide, H tall, D deep.
const W = 400, H = 300, D = 230;
const box = (scale) => `
<div class="scene" style="transform:scale(${scale})">
  <div class="shadow"></div>
  <div class="box">
    <div class="face front">
      ${dots({ left: 20, top: 52, width: W - 40, height: 170, step: 7, r: 1.45, color: 'rgba(108,195,201,.7)', pins: ['japan', 'brazil', 'kenya', 'germany', 'united-states', 'india', 'australia'] })}
      <div class="flock">${mark(26)}<span>Diplomatica</span></div>
      <p class="fkick">COUNTRY DATA PACK</p>
      <div class="ftitle">Every country.<br><em>Cited</em> &amp; licensed.</div>
      <div class="band"><span>Commercial license</span><span>Resale-safe sources only</span></div>
    </div>
    <div class="face side">
      <p class="spine">DIPLOMATICA · DATA PACK</p>
      <ul class="formats"><li>CSV</li><li>Parquet</li><li>JSON Lines</li></ul>
      <div class="seal">${mark(30, COLOR.night, 1.8)}<span>Source &amp; license on every row</span></div>
    </div>
    <div class="face top">
      <div class="lid">${mark(44, COLOR.gold, 1.3)}</div>
      <div class="tape"></div>
    </div>
  </div>
</div>`;

const CSS = `
.scene{position:absolute;width:${W}px;height:${H}px;perspective:2200px;transform-origin:50% 50%}
.box{position:absolute;inset:0;transform-style:preserve-3d;transform:rotateX(-16deg) rotateY(-34deg)}
.face{position:absolute;left:0;top:0;overflow:hidden;backface-visibility:hidden}
.front{width:${W}px;height:${H}px;transform:translateZ(${D / 2}px);background:linear-gradient(160deg,#0f3d43 0%,#0b2b30 55%,#0a2226 100%);border:1px solid rgba(108,195,201,.35);border-radius:6px}
.side{width:${D}px;height:${H}px;left:${(W - D) / 2}px;transform:rotateY(90deg) translateZ(${W / 2}px);background:linear-gradient(180deg,#0a2a2f,#071c1f);border:1px solid rgba(108,195,201,.25);border-radius:6px;padding:26px 22px}
.top{width:${W}px;height:${D}px;top:${(H - D) / 2}px;transform:rotateX(90deg) translateZ(${H / 2}px);background:linear-gradient(135deg,#145057,#0e3a40);border:1px solid rgba(108,195,201,.4);border-radius:6px}
.flock{position:absolute;left:22px;top:18px;display:flex;align-items:center;gap:9px;font:600 22px "Inter Display","Inter",sans-serif;letter-spacing:-.02em;color:${COLOR.cream}}
.fkick{position:absolute;right:22px;top:24px;font:500 11px "JetBrains Mono",monospace;letter-spacing:.28em;color:${COLOR.signalTeal}}
.ftitle{position:absolute;left:22px;bottom:62px;font:600 29px/1.08 "Inter Display","Inter",sans-serif;letter-spacing:-.02em;color:${COLOR.cream}}
.ftitle em{font-style:normal;color:${COLOR.gold}}
.band{position:absolute;left:0;right:0;bottom:0;height:42px;background:${COLOR.gold};color:${COLOR.night};display:flex;align-items:center;justify-content:space-between;padding:0 22px;font:600 12px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase}
.spine{font:600 12px "JetBrains Mono",monospace;letter-spacing:.3em;color:${COLOR.signalTeal};margin:0 0 22px}
.formats{list-style:none;padding:0;margin:0;display:grid;gap:9px}
.formats li{font:600 19px "Inter",sans-serif;color:${COLOR.cream};padding:8px 12px;border:1px solid rgba(108,195,201,.35);border-radius:8px;background:rgba(108,195,201,.06)}
.seal{position:absolute;left:22px;right:22px;bottom:22px;display:flex;align-items:center;gap:10px;background:${COLOR.cream};color:${COLOR.night};border-radius:10px;padding:10px 12px;font:600 12px/1.25 "Inter",sans-serif}
.lid{position:absolute;inset:0;transform:scaleY(-1);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;font:500 15px "JetBrains Mono",monospace;letter-spacing:.14em;color:#cfe3e4}
.tape{position:absolute;left:${W / 2 - 26}px;top:0;bottom:0;width:52px;background:rgba(243,217,164,.18);border-left:1px solid rgba(243,217,164,.35);border-right:1px solid rgba(243,217,164,.35)}
.shadow{position:absolute;left:-60px;right:-140px;bottom:-120px;height:90px;background:radial-gradient(ellipse at center,rgba(0,0,0,.55),rgba(0,0,0,0) 70%);transform:translateZ(-200px)}
.chip{position:absolute;display:flex;align-items:center;gap:12px;padding:10px 14px 10px 10px;background:rgba(14,21,24,.82);border:1px solid rgba(108,195,201,.35);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);backdrop-filter:blur(4px)}
.chip b{display:inline-flex;align-items:center;justify-content:center;min-width:64px;height:34px;padding:0 8px;border-radius:7px;background:${COLOR.signalTeal};color:${COLOR.night};font:700 13px "JetBrains Mono",monospace;letter-spacing:.06em}
.chip.gold b{background:${COLOR.gold}}
.chip span{font:500 15px "JetBrains Mono",monospace;color:#dfe7e8}
.glow{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(79,176,183,.28),rgba(79,176,183,0) 65%)}`;

const chips = (pos) => FILES.map(([t, f], i) => `<div class="chip${t === 'DIFF' || t === 'LIC' ? ' gold' : ''}" style="left:${pos[i][0]}px;top:${pos[i][1]}px"><b>${esc(t)}</b><span>${esc(f)}</span></div>`).join('');

// Page hero: 1200x800, box in the middle, file chips around it.
const hero = themePage(`<div class="glow" style="left:250px;top:60px;width:700px;height:700px"></div>
<div style="position:absolute;left:${600 - W / 2 + 10}px;top:${400 - H / 2 + 20}px;width:${W}px;height:${H}px">${box(1.18)}</div>
${chips([[60, 120], [70, 330], [40, 560], [835, 150], [905, 410], [880, 620]])}`, `${CSS}body{width:1200px;height:800px}`);

// Share card: 1200x630 with headline left, box right.
const card = themePage(`<div class="glow" style="left:600px;top:20px;width:600px;height:600px"></div>
<div class="wrap"><p class="kicker">Planned license</p><h1>The Country <em>Data Pack</em></h1><p class="sub">Resale-safe country facts as files, with commercial rights, history and a refresh schedule.</p></div>
<div style="position:absolute;left:720px;top:150px;width:${W}px;height:${H}px">${box(0.88)}</div>
${signature('diplomatica.io/bulk-data-license')}`, `${CSS}.wrap{position:absolute;left:64px;top:96px;width:520px}h1{font-size:64px;margin:22px 0 20px}.sub{font-size:23px;max-width:500px}`);

const b = await chromium.launch();
const shoot = async (html, w, h) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: 'load' });
  await p.waitForTimeout(400);
  const buf = await p.screenshot({ type: 'png' });
  await p.close();
  return buf;
};
const heroPng = await shoot(hero, 1200, 800);
await sharp(heroPng).webp({ quality: 86 }).toFile(path.join(OUT, 'diplomatica-country-data-pack-box.webp'));
await sharp(heroPng).resize(600, 400).webp({ quality: 84 }).toFile(path.join(OUT, 'diplomatica-country-data-pack-box-600.webp'));
const cardPng = await shoot(card, 1200, 630);
await sharp(cardPng).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(ROOT, 'public/media/cards/bulk-data-license.jpg'));
await b.close();
console.log('bulk package art written to public/media/bulk/ and public/media/cards/bulk-data-license.jpg');
