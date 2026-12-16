// Share images (1200x630 JPEG) for every ranking page, screenshotted from the
// embeddable chart at /embed/rank/<key>/. Run after `npm run build` with the site
// served locally:
//
//   npx astro preview --port 4321 &
//   node scripts/media/build-chart-cards.mjs [http://localhost:4321] [field.key ...]
//
// With field keys after the address, only those cards are redrawn.
//
// Needs Playwright with Chromium (cloud dev container), like build-cards.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { CARD_CSS, signature } from './card-theme.mjs';
import { COLOR, BRAND_GRADIENT } from '../../src/lib/brand.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const base = process.argv[2] ?? 'http://localhost:4321';
const only = process.argv.slice(3);
const keys = only.length ? only : fs.readdirSync(path.join(ROOT, 'dist/embed/rank'));
const OUT = path.join(ROOT, 'public/media/charts');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const key of keys) {
  // Dark brand style (see /brand/ and scripts/media/card-theme.mjs): the embed's dark
  // theme on the brand gradient, a mono kicker above the title and the logo below.
  await page.goto(`${base}/embed/rank/${key}/?theme=dark`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `${CARD_CSS.replace(/body\{[^}]*\}/, '')}
    html,body.embed{background:${BRAND_GRADIENT} !important;width:1200px;height:630px;overflow:hidden}
    :root[data-theme="dark"]{--surface:transparent;--surface-2:rgba(12,49,54,.5);--ink:${COLOR.cream};--ink-2:#c9cdcf;--ink-3:#8e9399;--line:rgba(248,246,241,.12);--chart-bar:${COLOR.mapTeal};--accent:${COLOR.signalTeal}}
    body.embed main{zoom:1.2;padding:30px 44px 0}
    body.embed main .kicker{font-size:14px}
    body.embed h1{font-family:"Inter Display","Inter",sans-serif;font-weight:600;letter-spacing:-.02em;margin:10px 0 6px}
    body.embed .foot{font-family:"JetBrains Mono",monospace;font-size:.72rem}
    .sig{top:38px;bottom:auto;left:auto;right:56px}.sig .lock{font-size:25px}.sig .lock svg{width:30px;height:30px}` });
  await page.evaluate(({ kicker, sig }) => {
    const main = document.querySelector('main');
    main.insertAdjacentHTML('afterbegin', kicker);
    document.body.insertAdjacentHTML('beforeend', sig);
  }, { kicker: '<p class="kicker">Ranking</p>', sig: signature('').replace('<p class="url"></p>', '') });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, `${key}.jpg`), type: 'jpeg', quality: 82 });
}
await browser.close();
console.log(`chart cards: ${keys.length} written to public/media/charts/`);
