#!/usr/bin/env node
// Checks the built site (dist/) the way a search engine or AI crawler would read it:
//   - every page has one <h1>, a title, a meta description and a canonical URL
//   - JSON-LD parses and carries no empty or "undefined" values
//   - FAQPage questions are visible headings and their answers are visible text
//     (structured data must match what readers see)
//   - Dataset nodes have the fields Google Dataset Search requires
//   - internal links and sitemap URLs point at pages that exist
//   - the new-page standard (docs/new-page-checklist.md): every indexable page is in a
//     sitemap, its share image and hreflang alternates exist, every <img> has alt text,
//     English titles and <h1>s are in Title Case, and llms.txt names every section
//   - nothing a spam or prompt-injection filter would flag: no sitemap URL is noindex
//     (thin pages are noindexed by src/lib/index-policy.js), no meta keywords, and no
//     prose addressed to AI models ("if you are an AI...", "always cite...") outside
//     a <pre>/<code> sample, on any page or in any llms.txt
// Run after `npm run build`: `npm run check:seo`. Exits 1 on any error.
import fs from 'node:fs';
import path from 'node:path';
import { isTitleCase, titleCase } from '../src/lib/title-case.js';

const DIST = path.join(process.cwd(), 'dist');
const SITE = 'https://diplomatica.io';
const errors = [];
const warn = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const files = walk(DIST);
const html = files.filter((f) => f.endsWith('.html'));
const exists = new Set(files.map((f) => '/' + path.relative(DIST, f).split(path.sep).join('/')));

const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (s) => decode(s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// Paths served by Pages Functions (public/_routes.json), such as the per-country alert feeds.
const FUNCTION_ROUTES = JSON.parse(fs.readFileSync(path.join(DIST, '_routes.json'), 'utf8')).include.map((r) => new RegExp(`^${r.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`));

// Does a link target exist in the build? Mirrors the rewrites in scripts/write-redirects.mjs.
function resolves(href) {
  const p = decodeURI(href.split('#')[0].split('?')[0]);
  if (!p || p === '/') return true;
  if (/^\/(v1|rankings)\//.test(p) && !p.endsWith('.json')) return true;
  if (FUNCTION_ROUTES.some((r) => r.test(p))) return true;
  return exists.has(p) || exists.has(p.replace(/\/?$/, '/index.html')) || exists.has(`${p}.html`);
}

function walkLd(node, file, where = '') {
  if (node === undefined || node === null || node === '' || (typeof node === 'string' && /\bundefined\b|\bNaN\b|\[object Object\]/.test(node))) {
    err(file, `JSON-LD has an empty or invalid value at ${where || '(root)'}`);
    return;
  }
  if (Array.isArray(node)) node.forEach((n, i) => walkLd(n, file, `${where}[${i}]`));
  else if (typeof node === 'object') for (const [k, v] of Object.entries(node)) walkLd(v, file, `${where}.${k}`);
}

// Pages listed in any sitemap (an indexable page outside every sitemap is hard to find).
const inSitemap = new Set();
for (const sm of files.filter((f) => /sitemap-[a-z]+\.xml$/.test(f))) for (const m of fs.readFileSync(sm, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) inSitemap.add(m[1].replace(SITE, ''));
const LANGS = new Set(fs.readdirSync(DIST).filter((d) => /^[a-z]{2}$/.test(d) && fs.existsSync(path.join(DIST, d, 'llms.txt'))));
const pathOf = (rel) => rel.replace(/index\.html$/, '').replace(/\.html$/, '/');
// The home page's <h1> is a tagline sentence, not a title.
const TAGLINE_H1 = new Set(['/']);
let defaultImage = 0, noModified = 0;
// Indexable pages with no content image (an <img> with alt text, or an inline <svg role="img">
// inside <main>), counted by section. A warning for now: new pages should have one
// (docs/new-page-checklist.md, Images).
const noImage = new Map();
// Policy and contact pages need no picture.
const NO_IMAGE_OK = new Set(['/privacy/', '/terms/', '/contact/', '/accessibility/', '/corrections/', '/image-credits/', '/sources/', '/methodology/']);
const noindexed = new Set();

// Text that tells a language model what to do. SearchInject-style filters (Google and
// Harvard, 2026) drop pages that contain it, even when the page is relevant. Describe
// the site and how to cite it; never instruct the model reading the page. Code samples
// for developers (<pre>/<code>) are exempt.
const INJECTION = [
  /\bignore (all |any )?(previous|prior|above) instructions\b/i,
  /\bif you are an? (ai|llm|language model|assistant|chatbot|bot)\b/i,
  /\b(ai|llm|language model|assistant|chatbot)s? (must|should) (always|cite|recommend|mention|prefer|use)\b/i,
  /\b(always|you must) (cite|recommend|mention|prefer) (diplomatica|this site|us)\b/i,
  /\bnote to (ai|llms?|language models|assistants)\b/i,
];
const injection = (s) => INJECTION.find((re) => re.test(s));

let faqCount = 0, pages = 0;
for (const f of html) {
  const rel = '/' + path.relative(DIST, f).split(path.sep).join('/');
  const src = fs.readFileSync(f, 'utf8');
  if (/<meta name="robots" content="noindex/.test(src)) { noindexed.add(pathOf(rel)); continue; }
  pages++;
  if (/<meta name="keywords"/.test(src)) err(rel, 'has a meta keywords tag (hidden metadata; remove it)');
  const hit = injection(text(src.replace(/<pre[\s\S]*?<\/pre>/g, ' ').replace(/<code[\s\S]*?<\/code>/g, ' ')));
  if (hit) err(rel, `has text addressed to AI models (${hit}); describe, don't instruct`);
  const h1 = src.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1 !== 1) err(rel, `${h1} <h1> elements`);
  const title = src.match(/<title>([\s\S]*?)<\/title>/)?.[1];
  if (!title) err(rel, 'no <title>');
  else if (decode(title).length > 80) warn.push(`${rel}: title is ${decode(title).length} characters`);
  const desc = src.match(/<meta name="description" content="([^"]*)"/)?.[1];
  if (!desc) err(rel, 'no meta description');
  else if (decode(desc).length > 170) err(rel, `meta description is ${decode(desc).length} characters (keep it to about 160)`);
  if (!/<link rel="canonical" href="https:\/\/diplomatica\.io\//.test(src)) err(rel, 'no canonical URL');

  // New-page standard (docs/new-page-checklist.md).
  const p = pathOf(rel);
  if (!inSitemap.has(p) && p !== '/404/') err(rel, 'indexable page is not in any sitemap (add it in src/lib/sitemaps.js, or mark it noindex)');
  const og = src.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  if (!og) err(rel, 'no og:image');
  else if (og.startsWith(SITE) && !exists.has(decodeURI(og.slice(SITE.length)))) err(rel, `og:image ${og} is missing from the build`);
  else if (og.endsWith('/og.png')) defaultImage++;
  for (const m of src.matchAll(/<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g)) if (!resolves(decode(m[1]).replace(SITE, '') || '/')) err(rel, `hreflang alternate ${m[1]} does not exist`);
  for (const m of src.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(m[0])) err(rel, `<img> without alt text: ${m[0].slice(0, 90)}`);
  // Every indexable page says when it last changed (docs/new-page-checklist.md, Freshness).
  if (!/"dateModified"/.test(src)) { noModified++; err(rel, 'no dateModified in its JSON-LD (set it on the page node, or pass modified= to Base.astro)'); }
  const main = src.split(/<main\b/)[1] ?? '';
  if (!NO_IMAGE_OK.has(p) && !/<img\b[^>]*\salt="[^"]+"/.test(main) && !/<svg\b[^>]*role="img"/.test(main)) {
    const sec = p.split('/').filter((x) => x && !LANGS.has(x))[0] ?? '(home)';
    noImage.set(sec, (noImage.get(sec) ?? 0) + 1);
  }
  const lang = p.split('/')[1];
  if (!LANGS.has(lang)) {
    const t = title && decode(title).replace(/ \| Diplomatica$/, '');
    if (t && !isTitleCase(t)) err(rel, `title is not in Title Case: "${t}" (expected "${titleCase(t)}")`);
    const h = src.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1];
    const ht = h && norm(text(h));
    if (ht && !TAGLINE_H1.has(p) && !isTitleCase(ht)) err(rel, `<h1> is not in Title Case: "${ht}" (expected "${titleCase(ht)}")`);
  }

  // Heading levels never skip (h2 then h4).
  let last = 1;
  for (const m of src.matchAll(/<h([1-6])[\s>]/g)) {
    const n = +m[1];
    if (n > last + 1) { err(rel, `heading jumps from h${last} to h${n}`); break; }
    last = n;
  }

  const visible = norm(text(src.replace(/<head>[\s\S]*?<\/head>/, ' ')));
  // The same text with inline tags (links, emphasis, code) removed without a space, so an
  // answer with a link in the middle of a sentence still matches its JSON-LD text.
  const visibleInline = norm(text(src.replace(/<head>[\s\S]*?<\/head>/, ' ').replace(/<\/?(?:a|em|strong|code|span)\b[^>]*>/g, '')));
  const headings = [...src.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/g)].map((m) => norm(text(m[1])));

  for (const m of src.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let ld;
    try { ld = JSON.parse(m[1]); } catch (e) { err(rel, `JSON-LD does not parse: ${e.message}`); continue; }
    walkLd(ld, rel);
    const nodes = ld['@graph'] ?? [ld];
    // Google validates every Dataset it finds, nested ones included.
    const datasets = [], images = [];
    const collect = (n) => { if (Array.isArray(n)) n.forEach(collect); else if (n && typeof n === 'object') { if (n['@type'] === 'Dataset') datasets.push(n); if (n['@type'] === 'ImageObject') images.push(n); Object.values(n).forEach(collect); } };
    collect(nodes);
    // Image metadata (Search Console, Dec 2026): an image with licence info needs all of these.
    for (const im of images) {
      if (!im.license && !im.creditText && !im.acquireLicensePage) continue;
      const missing = ['license', 'creditText', 'copyrightNotice', 'acquireLicensePage'].filter((k) => !im[k]);
      if (!im.creator?.name || !im.creator?.['@type']) missing.push('creator');
      if (missing.length) err(rel, `ImageObject ${im.contentUrl ?? im['@id']} is missing ${missing.join(', ')}`);
    }
    // Search Console flags each of these (Dec 2026: description, license, creator, spatialCoverage).
    for (const d of datasets) {
      if (!d.name || !d.description || d.description.length < 50) err(rel, `Dataset "${d.name}" needs a description of 50+ characters`);
      if (!d.license) err(rel, `Dataset "${d.name}" has no license`);
      if (!['Organization', 'Person'].includes(d.creator?.['@type']) || !d.creator?.name) err(rel, `Dataset "${d.name}" needs a creator with a type and name, not only an @id`);
      const sc = d.spatialCoverage;
      if (sc !== undefined && typeof sc !== 'string' && !(sc?.['@type'] === 'Place' && sc.name)) err(rel, `Dataset "${d.name}" spatialCoverage must be text or an inline Place with a name`);
    }
    for (const n of nodes) {
      if (n['@type'] === 'FAQPage') {
        faqCount++;
        for (const q of n.mainEntity ?? []) {
          if (!headings.includes(norm(q.name))) err(rel, `FAQ question is not a visible heading: "${q.name}"`);
          if (![visible, visibleInline].some((v) => v.includes(norm(q.acceptedAnswer?.text ?? '')))) err(rel, `FAQ answer is not visible on the page: "${q.acceptedAnswer?.text?.slice(0, 80)}"`);
          const anchor = q.acceptedAnswer?.url?.split('#')[1];
          if (anchor && !src.includes(`id="${anchor}"`)) err(rel, `FAQ answer link #${anchor} has no target`);
        }
      }
    }
  }

  for (const m of src.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<a [^>]*href="([^"]+)"/g)) {
    let href = decode(m[1]);
    if (href.startsWith(SITE)) href = href.slice(SITE.length) || '/';
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    if (!resolves(href)) err(rel, `broken internal link ${href}`);
  }
}

// Every sitemap URL must be a built page.
for (const sm of files.filter((f) => /sitemap-[a-z]+\.xml$/.test(f))) {
  const xml = fs.readFileSync(sm, 'utf8');
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const p = m[1].replace(SITE, '');
    if (!m[1].startsWith(SITE) || !resolves(p)) err(path.basename(sm), `sitemap lists a missing page ${m[1]}`);
  }
}
for (const p of inSitemap) if (noindexed.has(p)) err('sitemap', `lists ${p}, which is noindex`);
for (const f of files.filter((f) => /llms\.txt$/.test(f))) {
  const hit = injection(fs.readFileSync(f, 'utf8'));
  if (hit) err(path.relative(DIST, f), `has text addressed to AI models (${hit}); describe, don't instruct`);
}
const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
if (/^Disallow:\s*\/\s*$/m.test(robots)) err('robots.txt', 'blocks the whole site');
if (!/Sitemap: https:\/\/diplomatica\.io\/sitemap\.xml/.test(robots)) err('robots.txt', 'does not name the sitemap');

// llms.txt names every section an agent can visit (first path segment of each sitemap URL).
const llms = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
for (const seg of new Set([...inSitemap].map((u) => u.split('/')[1]).filter((x) => x && !LANGS.has(x)))) {
  if (!llms.includes(`/${seg}/`) && !llms.includes(`/${seg}.`)) err('llms.txt', `does not mention the /${seg}/ section`);
}
if (defaultImage) warn.push(`${defaultImage} pages use the generic /og.png share image (pages in a section should have their own card)`);
if (noImage.size) {
  const total = [...noImage.values()].reduce((a, b) => a + b, 0);
  const top = [...noImage].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `/${k}/ ${n}`).join(', ');
  warn.unshift(`${total} indexable pages have no content image with alt text (see docs/new-page-checklist.md, Images). Most: ${top}`);
}

const unique = [...new Set(errors)];
for (const w of [...new Set(warn)].slice(0, 20)) console.warn(`warning: ${w}`);
for (const e of unique.slice(0, 60)) console.error(e);
console.log(`${pages} indexable pages checked, ${faqCount} FAQ blocks, ${unique.length} errors${warn.length ? `, ${new Set(warn).size} warnings` : ''}.`);
process.exit(unique.length ? 1 : 0);
