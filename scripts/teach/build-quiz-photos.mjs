// Small JPEG images for World Quiz picture and map questions, under code names so the
// file name does not give the answer away. JPEG keeps the printed PDFs small
// (Chromium embeds WebP uncompressed, and 190 vector maps make a very large file).
//   photos/<code>.jpg      400 px copies of the country photos (ImageMagick `convert`)
//   map-thumbs/<code>.jpg  360 px renders of the mystery maps, for the question bank (Playwright)
//
//   npm run build:quiz-photos
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { getEntities, getMedia } from '../../src/lib/data.js';
import { photoCode, mapCode, mysteryMapSvg, questionBank } from '../../src/lib/quiz.js';

const sync = (dir, keep) => { for (const f of fs.readdirSync(dir)) if (!keep.has(f)) { fs.rmSync(path.join(dir, f)); console.log(`removed ${f}`); } };
const bank = questionBank('high');

const PHOTOS = path.resolve('public/teach/quiz/photos');
fs.mkdirSync(PHOTOS, { recursive: true });
const keepPhotos = new Set();
const used = new Set(bank.filter((q) => q.image?.kind === 'photo').map((q) => q.entity));
for (const e of getEntities().filter((x) => used.has(x.id))) {
  const m = getMedia(e.id).photo;
  const file = `${photoCode(e.id)}.jpg`;
  keepPhotos.add(file);
  const dst = path.join(PHOTOS, file);
  if (fs.existsSync(dst)) continue;
  execFileSync('convert', [path.resolve(`public${m.path_small ?? m.path}`), '-resize', '400x', '-strip', '-quality', '72', dst]);
  console.log(`wrote ${path.relative(process.cwd(), dst)}`);
}
sync(PHOTOS, keepPhotos);

const THUMBS = path.resolve('public/teach/quiz/map-thumbs');
fs.mkdirSync(THUMBS, { recursive: true });
const keepThumbs = new Set();
const mapIds = bank.filter((q) => q.image?.kind === 'map').map((q) => q.entity);
const todo = mapIds.filter((id) => { const f = `${mapCode(id)}.jpg`; keepThumbs.add(f); return !fs.existsSync(path.join(THUMBS, f)); });
if (todo.length) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 252 }, colorScheme: 'light' });
  for (const id of todo) {
    const svg = mysteryMapSvg(id).replace('<svg ', '<svg style="width:360px;height:252px;display:block" ');
    await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
    const dst = path.join(THUMBS, `${mapCode(id)}.jpg`);
    await page.screenshot({ path: dst, type: 'jpeg', quality: 70, clip: { x: 0, y: 0, width: 360, height: 252 } });
    console.log(`wrote ${path.relative(process.cwd(), dst)}`);
  }
  await browser.close();
}
sync(THUMBS, keepThumbs);
