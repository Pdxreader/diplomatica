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
import { esc, page as themePage, signature, source, dots, fit } from './card-theme.mjs';
import { COLOR } from '../../src/lib/brand.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'public/media/cards/finance');
const pub = (p) => `file://${path.join(ROOT, 'public', p)}`;
fs.mkdirSync(OUT, { recursive: true });

// Dark brand style (scripts/media/card-theme.mjs) with the finance pieces (flags,
// currency codes, coin symbols) on the right.
const CSS = `.wrap{position:absolute;left:64px;top:92px}h1{margin:22px 0 20px}.sub{font-size:23px}
.flags{display:flex;flex-wrap:wrap;gap:14px}
.flags img{height:66px;width:88px;object-fit:cover;border-radius:6px;box-shadow:0 0 0 1px rgba(248,246,241,.22)}
.big img{height:150px;width:200px;border-radius:10px}
.code{font-family:"JetBrains Mono",monospace;font-weight:400;color:${COLOR.gold}}
.mono{width:210px;height:210px;border-radius:50%;display:grid;place-items:center;background:rgba(12,49,54,.6);color:${COLOR.gold};font:500 56px "JetBrains Mono",monospace;box-shadow:inset 0 0 0 3px ${COLOR.gold}}
.right{position:absolute;right:64px;top:50%;transform:translateY(-50%)}`;
const card = ({ kicker, title, sub, side = '', foot = 'Cited and dated, from central banks' }) => themePage(`${side}${source(foot)}<div class="wrap"><p class="kicker">${esc(kicker)}</p>
<h1 style="font-size:${fit(title, 72)}px;max-width:${side ? 620 : 1000}px">${esc(title)}</h1>${sub ? `<p class="sub" style="max-width:${side ? 540 : 720}px">${esc(sub)}</p>` : ''}</div>
${signature('diplomatica.io/finance')}`, CSS);
const flagImg = (p, alt = '') => `<img src="${pub(p)}" alt="${esc(alt)}">`;

// World map of currency areas as dots: euro users in gold, US dollar users in cream.
function currencyAreaMap() {
  const eur = getCurrency('EUR').places.map((p) => p.id);
  const usd = getCurrency('USD').places.map((p) => p.id);
  const hi = Object.fromEntries([...eur.map((id) => [id, COLOR.gold]), ...usd.map((id) => [id, COLOR.cream])]);
  return dots({ left: 560, top: 130, width: 620, height: 330, hi });
}

const majors = ['USD', 'EUR', 'JPY', 'GBP', 'CNY', 'CHF', 'CAD', 'AUD', 'INR', 'MXN', 'KRW', 'BRL'].map(getCurrency).filter(Boolean);
const jobs = [];
jobs.push(['finance', card({ kicker: 'World Finance', title: 'Currencies, Exchange Rates and Crypto', sub: 'Central bank rates for the world’s currencies and plain-language crypto guides.', side: currencyAreaMap() })]);
jobs.push(['currencies', card({ kicker: 'World Finance', title: 'World Currencies and Exchange Rates', sub: `${getCurrencies().length} currencies, the places that use them, and central bank rates.`,
  side: `<div class="right flags" style="width:420px">${majors.map((c) => currencyFlag(c)).filter(Boolean).slice(0, 12).map((f) => flagImg(f.path)).join('')}</div>` })]);
jobs.push(['compare', card({ kicker: 'World Finance', title: 'Compare Two Currencies', sub: 'Chart any pair of currencies over up to five years.', side: `<div class="right"><p class="code" style="font-size:88px;text-align:center;line-height:1.1">USD<br>⇄<br>EUR</p></div>` })]);
jobs.push(['crypto', card({ kicker: 'World Finance', title: 'Cryptocurrencies Explained', sub: `What ${getCoins().length} major coins and tokens are, who made them and how they work.`,
  side: `<div class="right" style="display:grid;grid-template-columns:repeat(3,120px);gap:16px">${getCoins().slice(0, 9).map((c) => `<div class="mono" style="width:120px;height:120px;font-size:${c.symbol.length > 4 ? 20 : 28}px;box-shadow:inset 0 0 0 2px ${COLOR.gold}">${esc(c.symbol)}</div>`).join('')}</div>`, foot: 'Plain-language guides, cited and dated' })]);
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
  await tab.evaluate(() => document.fonts.ready);
  await tab.waitForTimeout(30);
  await tab.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 80 });
  n++;
}
fs.rmSync(tmp, { force: true });
await browser.close();
console.log(`finance cards: ${n} written to public/media/cards/finance/`);
