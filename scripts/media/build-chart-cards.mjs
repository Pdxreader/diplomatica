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
  await page.goto(`${base}/embed/rank/${key}/`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'body.embed main{zoom:1.32;padding:18px 26px 10px}' });
  await page.screenshot({ path: path.join(OUT, `${key}.jpg`), type: 'jpeg', quality: 82 });
}
await browser.close();
console.log(`chart cards: ${keys.length} written to public/media/charts/`);
