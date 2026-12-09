// Print each classroom lesson page to a PDF, plus one PDF per school level.
//
//   npm run build && npm run build:lesson-pdfs && npm run build
//
// The PDFs are committed under public/teach/pdf/ (Cloudflare's build has no browser),
// so re-run this after changing a lesson and build again so the pages link the PDFs.
// Needs Playwright with Chromium, and pdfunite (poppler-utils) for the level packs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { LESSONS, LEVELS, lessonsByLevel, pdfPath, packPath } from '../../src/lib/lessons.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const DIST = path.resolve('dist');
const OUT = path.resolve('public');
if (!fs.existsSync(path.join(DIST, 'teach/index.html'))) {
  console.error('Run `npm run build` first: dist/teach/ is missing.');
  process.exit(1);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(DIST, p);
  if (!file.startsWith(DIST) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const page = await browser.newPage();
// No analytics or other outside requests while printing.
await page.route('**/*', (route) => (route.request().url().startsWith(base) ? route.continue() : route.abort()));
await page.emulateMedia({ media: 'print', colorScheme: 'light' });

fs.mkdirSync(path.join(OUT, 'teach/pdf'), { recursive: true });
const footer = (lesson) => `<div style="font-size:8px;color:#666;width:100%;padding:0 15mm;display:flex;justify-content:space-between;font-family:Arial,sans-serif">
  <span>${lesson.title} · diplomatica.io/teach/${lesson.slug}/ · CC BY 4.0</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;

for (const lesson of LESSONS) {
  await page.goto(`${base}/teach/${lesson.slug}/`, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map((i) => (i.loading = 'eager', i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))));
  const file = path.join(OUT, pdfPath(lesson));
  await page.pdf({ path: file, format: 'Letter', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: footer(lesson), margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' } });
  console.log(`wrote ${path.relative(process.cwd(), file)}`);
}
await browser.close();
server.close();

for (const lv of LEVELS) {
  const parts = lessonsByLevel(lv.id).map((l) => path.join(OUT, pdfPath(l)));
  const file = path.join(OUT, packPath(lv));
  execFileSync('pdfunite', [...parts, file]);
  console.log(`wrote ${path.relative(process.cwd(), file)}`);
}
