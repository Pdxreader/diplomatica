// Print the World Quiz pages (/teach/quiz/) to PDFs: per level, the study guide, each
// practice test plus one PDF of all tests, each card deck, and the question bank.
//
//   npm run build && npm run build:quiz-pdfs && npm run build
//   npm run build:quiz-pdfs -- middle-cards high-question-bank   (only PDFs whose name contains one of these)
//
// The PDFs are committed under public/teach/quiz/pdf/ (Cloudflare's build has no
// browser). Needs Playwright with Chromium, and pdfunite (poppler-utils).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { QUIZ_LEVELS, QUIZ_NAME, practiceTests, decks, quizPdf } from '../../src/lib/quiz.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const DIST = path.resolve('dist');
const OUT = path.resolve('public');
if (!fs.existsSync(path.join(DIST, 'teach/quiz/index.html'))) {
  console.error('Run `npm run build` first: dist/teach/quiz/ is missing.');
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
await page.route('**/*', (route) => (route.request().url().startsWith(base) ? route.continue() : route.abort()));
await page.emulateMedia({ media: 'print', colorScheme: 'light' });
fs.mkdirSync(path.join(OUT, 'teach/quiz/pdf'), { recursive: true });

const footer = (label, url) => `<div style="font-size:8px;color:#666;width:100%;padding:0 12mm;display:flex;justify-content:space-between;font-family:Arial,sans-serif">
  <span>${QUIZ_NAME} · ${label} · diplomatica.io${url} · CC BY 4.0</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;

const only = process.argv.slice(2);
async function print(url, file, label, { cards = false } = {}) {
  if (only.length && !only.some((o) => path.basename(file).includes(o))) return;
  await page.goto(`${base}${url}`, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => Promise.all([...document.images].map((i) => (i.loading = 'eager', i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))));
  const margin = cards ? { top: '10mm', bottom: '14mm', left: '10mm', right: '10mm' } : { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' };
  await page.pdf({ path: file, format: 'Letter', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: footer(label, url), margin, timeout: 300000 });
  console.log(`wrote ${path.relative(process.cwd(), file)} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`);
}

for (const lv of QUIZ_LEVELS) {
  const out = (slug) => path.join(OUT, quizPdf(lv.id, slug));
  await print(`/teach/quiz/${lv.id}/study-guide/`, out('study-guide'), `${lv.label} study guide`);
  const tests = practiceTests(lv.id);
  for (const t of tests) await print(`/teach/quiz/${lv.id}/${t.slug}/`, out(t.slug), `${lv.label} practice test ${t.n}`);
  if (!only.length || only.some((o) => `${lv.id}-test`.includes(o) || o.includes('all-tests'))) {
    execFileSync('pdfunite', [...tests.map((t) => out(t.slug)), out('all-tests')]);
    console.log(`wrote ${path.relative(process.cwd(), out('all-tests'))}`);
  }
  for (const d of decks(lv.id)) await print(`/teach/quiz/${lv.id}/${d.slug}/`, out(d.slug), `${lv.label} ${d.name.toLowerCase()} cards`, { cards: true });
  await print(`/teach/quiz/${lv.id}/question-bank/`, out('question-bank'), `${lv.label} question bank`);
}
await browser.close();
server.close();
