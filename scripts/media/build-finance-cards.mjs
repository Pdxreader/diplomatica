// Share cards (Open Graph / Twitter, 1200x630 JPEG) for the World Finance pages:
// the hub, currencies list, compare tool, crypto list, every currency, every major
// pair and every coin guide. Built only from our own drawing, Natural Earth borders
// (public domain) and the MIT flags, so each card is CC BY 4.0 like the country cards.
//
// Cards carry no rates or prices on purpose: they are static images and would go
// stale (and CoinGecko prices may not leave our web pages).
//
//   node scripts/media/build-finance-cards.mjs              (all)
//   node scripts/media/build-finance-cards.mjs currency-jpy coin-bitcoin   (only these)
//
// Run from the repo root. Needs Playwright with Chromium (cloud dev container), like
// build-cards.mjs. Writes public/media/cards/finance/<name>.jpg.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { getCurrencies, getCurrency, getCoins, pairPaths, currencyFlag } from '../../src/lib/finance.js';
import { getMedia } from '../../src/lib/data.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'public/media/cards/finance');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const pub = (p) => `file://${path.join(ROOT, 'public', p)}`;
fs.mkdirSync(OUT, { recursive: true });

const CSS = `*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#f8f6f1;font-family:"DejaVu Sans",Arial,sans-serif;color:#1a1d21;position:relative;overflow:hidden}
.top{position:absolute;left:0;top:0;right:0;height:10px;background:#0e5a63}
.wrap{position:absolute;inset:10px 0 0 0;padding:56px 64px;display:flex;flex-direction:column;justify-content:space-between}
.kicker{font-size:22px;letter-spacing:.08em;text-transform:uppercase;color:#0e5a63;font-weight:700}
h1{font-family:"DejaVu Serif",Georgia,serif;line-height:1.08;margin:18px 0 14px}
.sub{font-size:25px;color:#4a4f57;line-height:1.35;max-width:720px}
.brand{font-size:21px;color:#0e5a63;font-weight:700}.brand span{color:#6f747c;font-weight:400}
.flags{display:flex;flex-wrap:wrap;gap:14px}
.flags img{height:66px;width:88px;object-fit:cover;border-radius:6px;box-shadow:0 0 0 1px #e3ded2}
.big img{height:150px;width:200px;border-radius:10px}
.code{font-family:"DejaVu Sans Mono",monospace;font-weight:700;color:#0e5a63}
.mono{width:210px;height:210px;border-radius:50%;display:grid;place-items:center;background:#e2efef;color:#0b4a52;font:700 56px "DejaVu Sans Mono",monospace;box-shadow:inset 0 0 0 6px #0e5a63}
.right{position:absolute;right:64px;top:50%;transform:translateY(-50%)}
.map{position:absolute;right:10px;bottom:24px;width:660px}
.map path{stroke:#f8f6f1;stroke-width:.6}`;
const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="top"></div>${body}</body></html>`;
const size = (t, big = 72) => (t.length > 34 ? big * 0.6 : t.length > 24 ? big * 0.72 : t.length > 16 ? big * 0.86 : big);
const card = ({ kicker, title, sub, side = '', foot = 'Cited and dated, from central banks' }) => page(`${side}<div class="wrap"><div><p class="kicker">${esc(kicker)}</p>
<h1 style="font-size:${size(title)}px;max-width:${side ? 640 : 1000}px">${esc(title)}</h1>${sub ? `<p class="sub" style="max-width:${side ? 540 : 720}px">${esc(sub)}</p>` : ''}</div>
<p class="brand">Diplomatica Factbook<br><span>${esc(foot)}</span></p></div>`);
const flagImg = (p, alt = '') => `<img src="${pub(p)}" alt="${esc(alt)}">`;

// World map of currency areas: euro and US dollar users picked out, everyone else in teal.
function currencyAreaMap() {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-map.json'), 'utf8'));
  const eur = new Set(getCurrency('EUR').places.map((p) => p.id));
  const usd = new Set(getCurrency('USD').places.map((p) => p.id));
  const fill = (id) => (eur.has(id) ? '#2b858c' : usd.has(id) ? '#0c535b' : '#9fcfd2');
  return `<svg class="map" viewBox="0 0 ${m.width} ${m.height}">${Object.entries(m.paths).map(([id, d]) => `<path d="${d}" fill="${fill(id)}"/>`).join('')}</svg>`;
}

const majors = ['USD', 'EUR', 'JPY', 'GBP', 'CNY', 'CHF', 'CAD', 'AUD', 'INR', 'MXN', 'KRW', 'BRL'].map(getCurrency).filter(Boolean);
const jobs = [];
jobs.push(['finance', card({ kicker: 'World Finance', title: 'Currencies, Exchange Rates and Crypto', sub: 'Central bank rates for the world’s currencies and plain-language crypto guides.', side: currencyAreaMap() })]);
jobs.push(['currencies', card({ kicker: 'World Finance', title: 'World Currencies and Exchange Rates', sub: `${getCurrencies().length} currencies, the places that use them, and central bank rates.`,
  side: `<div class="right flags" style="width:420px">${majors.map((c) => currencyFlag(c)).filter(Boolean).slice(0, 12).map((f) => flagImg(f.path)).join('')}</div>` })]);
jobs.push(['compare', card({ kicker: 'World Finance', title: 'Compare Two Currencies', sub: 'Chart any pair of currencies over up to five years.', side: `<div class="right"><p class="code" style="font-size:88px;text-align:center;line-height:1.1">USD<br>⇄<br>EUR</p></div>` })]);
jobs.push(['crypto', card({ kicker: 'World Finance', title: 'Cryptocurrencies Explained', sub: `What ${getCoins().length} major coins and tokens are, who made them and how they work.`,
  side: `<div class="right" style="display:grid;grid-template-columns:repeat(3,120px);gap:16px">${getCoins().slice(0, 9).map((c) => `<div class="mono" style="width:120px;height:120px;font-size:${c.symbol.length > 4 ? 20 : 28}px;box-shadow:inset 0 0 0 4px #0e5a63">${esc(c.symbol)}</div>`).join('')}</div>`, foot: 'Plain-language guides, cited and dated' })]);
for (const c of getCurrencies()) {
  const f = currencyFlag(c);
  const flags = f ? [f.path] : c.places.map((p) => getMedia(p.id).flag?.path).filter(Boolean).slice(0, 6);
  const where = c.places.length === 1 ? c.places[0].name : c.places.length === 2 ? `${c.places[0].name} and ${c.places[1].name}` : `${c.places.length} countries and territories`;
  jobs.push([`currency-${c.slug}`, card({ kicker: `${c.code} · Currency`, title: c.name, sub: `The currency of ${where}. Exchange rates, history and a converter.`,
    side: flags.length ? `<div class="right flags ${flags.length === 1 ? 'big' : ''}" style="width:${flags.length === 1 ? 200 : 300}px">${flags.map((p) => flagImg(p)).join('')}</div>` : `<div class="right"><div class="mono">${esc(c.code)}</div></div>` })]);
}
for (const p of pairPaths()) {
  const [a, b] = p.split('-to-').map(getCurrency);
  const fa = currencyFlag(a), fb = currencyFlag(b);
  jobs.push([`pair-${p}`, card({ kicker: 'Exchange rate', title: `${a.code} to ${b.code}`, sub: `${a.name} to ${b.name}: central bank rate, history and converter.`,
    side: `<div class="right flags" style="width:200px">${[fa, fb].filter(Boolean).map((f) => `<div class="big">${flagImg(f.path)}</div>`).join('')}</div>` })]);
}
for (const c of getCoins()) {
  jobs.push([`coin-${c.slug}`, card({ kicker: `${c.symbol} · Crypto guide`, title: c.name, sub: 'What it is, who made it, how it works and key facts.',
    side: `<div class="right"><div class="mono" style="font-size:${c.symbol.length > 4 ? 40 : 56}px">${esc(c.symbol)}</div></div>`, foot: 'Plain-language guides, cited and dated' })]);
}

const only = new Set(process.argv.slice(2));
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const tmp = path.join(OUT, '.card.html');
let n = 0;
for (const [name, html] of jobs) {
  if (only.size && !only.has(name)) continue;
  fs.writeFileSync(tmp, html);
  await tab.goto('file://' + tmp);
  await tab.waitForTimeout(60);
  await tab.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 80 });
  n++;
}
fs.rmSync(tmp, { force: true });
await browser.close();
console.log(`finance cards: ${n} written to public/media/cards/finance/`);
