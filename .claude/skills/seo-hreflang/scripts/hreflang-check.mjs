#!/usr/bin/env node
// Checks the language versions of every built page: hreflang tags, and whether each
// translation has what its English page has. Rules are adapted from claude-seo's
// seo-hreflang skill (MIT, see ../LICENSE.txt), rewritten to read built HTML. No network.
//
//   node hreflang-check.mjs [dist] [--examples 5] [--json report.json]
//
// Exits 1 on an ERROR, 2 on bad input. Notes are leads to look at, not failures.
import fs from 'node:fs';
import path from 'node:path';

const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const clean = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? '')]));

function ldTypes(node, out) {
  if (Array.isArray(node)) node.forEach((n) => ldTypes(n, out));
  else if (node && typeof node === 'object') {
    for (const t of [node['@type']].flat()) if (typeof t === 'string') out.add(t);
    Object.values(node).forEach((v) => ldTypes(v, out));
  }
  return out;
}

// Languages with their own script. Source titles and airport names stay in English, so a real
// translation here can be as low as 18%; below 15% the text was probably never translated.
const SCRIPT = { ar: /\p{Script=Arabic}/gu, zh: /\p{Script=Han}/gu, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu, ko: /\p{Script=Hangul}/gu };

export function readPage(html) {
  const head = html.slice(0, html.search(/<\/head>/i) + 1 || undefined);
  const main = (html.match(/<main\b[\s\S]*<\/main>/i)?.[0] ?? html).replace(/<!--[\s\S]*?-->/g, ' ');
  const page = { lang: attrs(html.match(/<html\b[^>]*>/i)?.[0] ?? '').lang ?? '', title: clean(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''), description: '', canonical: '', noindex: false, alternates: [] };
  for (const [tag] of head.matchAll(/<(?:meta|link)\b[^>]*>/gi)) {
    const a = attrs(tag);
    if (a.name?.toLowerCase() === 'description') page.description = a.content ?? '';
    if (a.name?.toLowerCase() === 'robots' && /noindex|none/i.test((a.content ?? '').replace(/[\w-]+\s*:\s*[^,;\s]+/g, ''))) page.noindex = true;
    if (a.rel?.toLowerCase() === 'canonical') page.canonical = a.href ?? '';
    if (a.rel?.toLowerCase() === 'alternate' && a.hreflang) page.alternates.push([a.hreflang, a.href ?? '']);
  }
  const text = clean(main.replace(/<(script|style|svg|template|pre|code)\b[\s\S]*?<\/\1>/gi, ' '));
  const script = SCRIPT[page.lang.split('-')[0]];
  const letters = script ? text.match(/\p{L}/gu)?.length ?? 0 : 0;
  const types = new Set();
  for (const [, block] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { ldTypes(JSON.parse(block), types); } catch { types.add('(invalid JSON-LD)'); } }
  return {
    ...page, h2: main.match(/<h2[\s>]/gi)?.length ?? 0, h3: main.match(/<h3[\s>]/gi)?.length ?? 0, img: main.match(/<img[\s>]/gi)?.length ?? 0, ld: [...types].sort(),
    ownScript: letters > 200 ? (text.match(script)?.length ?? 0) / letters : null,
  };
}

// A language, with an optional script and region: "pt", "zh-Hant", "es-MX".
export function codeProblem(code) {
  if (code === 'x-default') return null;
  const m = code.match(/^([a-z]{2})(?:-([A-Z][a-z]{3}))?(?:-([A-Z]{2}))?$/);
  if (!m) return 'must look like "pt", "zh-Hant" or "es-MX"';
  const known = (type, v) => new Intl.DisplayNames('en', { type, fallback: 'none' }).of(v);
  if (!known('language', m[1])) return `"${m[1]}" is not a language code${m[1] === 'jp' ? ' (Japanese is "ja")' : ''}`;
  if (m[3] && (!known('region', m[3]) || ['UK', 'EU', 'UN'].includes(m[3]))) return `"${m[3]}" is not a country code${m[3] === 'UK' ? ' (use GB)' : ''}`;
  return null;
}

// pages: Map of absolute URL to readPage() output.
export function check(pages) {
  const out = [];
  const allLangs = new Set([...pages.values()].flatMap((p) => p.alternates.map(([l]) => l)));
  for (const [url, p] of pages) {
    const add = (severity, rule, detail = '') => out.push({ severity, rule, url, detail });
    if (p.noindex) { if (p.alternates.length) add('NOTE', 'noindex page carries hreflang tags'); continue; }
    if (!p.lang) add('ERROR', 'no lang on <html>');
    if (!p.alternates.length) continue;
    if (p.canonical !== url) add('ERROR', 'hreflang on a page whose canonical is another URL', p.canonical);
    const langs = p.alternates.map(([l]) => l);
    for (const l of new Set(langs)) {
      const bad = codeProblem(l);
      if (bad) add('ERROR', 'invalid hreflang code', `${l}: ${bad}`);
      if (langs.filter((x) => x === l).length > 1) add('ERROR', 'same hreflang listed twice', l);
    }
    if (!langs.includes('x-default')) add('ERROR', 'no x-default');
    const self = p.alternates.filter(([l, h]) => l !== 'x-default' && h === url).map(([l]) => l);
    if (!self.length) add('ERROR', 'does not list itself');
    else if (p.lang && !self.some((l) => l.split('-')[0] === p.lang.split('-')[0])) add('ERROR', '<html lang> does not match its hreflang', `${p.lang} vs ${self.join(', ')}`);
    for (const [l, href] of p.alternates) {
      if (!href.startsWith('https://')) { add('ERROR', 'alternate is not a full https URL', `${l} ${href}`); continue; }
      const t = pages.get(href);
      if (!t) add('ERROR', 'alternate does not exist', `${l} ${href}`);
      else if (t.noindex) add('ERROR', 'alternate is noindex', `${l} ${href}`);
      else if (!t.alternates.some(([, h]) => h === url)) add('ERROR', 'alternate does not link back', `${l} ${href}`);
    }
    const missing = [...allLangs].filter((l) => !langs.includes(l));
    if (missing.length && p.lang.startsWith('en')) add('NOTE', 'page is not in every language', missing.join(', '));

    // Does the translation have what the English page has?
    const en = pages.get(p.alternates.find(([l]) => l.split('-')[0] === 'en')?.[1]);
    if (!en || en === p) continue;
    if (p.title && p.title === en.title) add('NOTE', 'title is the same as English', p.title);
    if (p.description && p.description === en.description) add('WARNING', 'description is still in English', p.description.slice(0, 100));
    const lost = en.ld.filter((t) => !p.ld.includes(t));
    if (lost.length) add('WARNING', 'structured data type missing from the translation', lost.join(', '));
    if (p.h2 !== en.h2) add('WARNING', 'different number of h2 sections from English', `${p.h2} vs ${en.h2}`);
    if (p.h3 !== en.h3) add('NOTE', 'different number of h3 headings from English', `${p.h3} vs ${en.h3}`);
    if (p.img !== en.img) add('WARNING', 'different number of images from English', `${p.img} vs ${en.img}`);
    if (p.ownScript !== null && p.ownScript < 0.15) add('WARNING', 'text looks untranslated', `${Math.round(p.ownScript * 100)}% of letters`);
  }
  return out;
}

export function readSite(dist, site) {
  const pages = new Map();
  const walk = (dir) => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, d.name);
      if (d.isDirectory()) walk(file);
      else if (d.name.endsWith('.html')) pages.set(`${site}/${path.relative(dist, file).split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1')}`, readPage(fs.readFileSync(file, 'utf8')));
    }
  };
  walk(dist);
  return pages;
}

function report(findings, total, examples) {
  const lines = [`Checked ${total} pages.`];
  for (const severity of ['ERROR', 'WARNING', 'NOTE']) {
    const rules = Map.groupBy(findings.filter((f) => f.severity === severity), (f) => f.rule);
    lines.push('', `${severity}: ${rules.size ? '' : 'none'}`);
    for (const [rule, hits] of [...rules].sort((x, y) => y[1].length - x[1].length)) {
      lines.push(`  ${rule}: ${hits.length}`);
      for (const f of hits.slice(0, examples)) lines.push(`    ${f.url}${f.detail ? `  (${f.detail})` : ''}`);
    }
  }
  return lines.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const json = opt('--json'); const examples = Number(opt('--examples') ?? 5); const site = opt('--site') ?? 'https://diplomatica.io';
  const dist = args[0] ?? 'dist';
  if (!fs.existsSync(dist)) { console.error(`${dist} does not exist. Run npm run build first.`); process.exit(2); }
  const pages = readSite(dist, site);
  if (!pages.size) { console.error(`No HTML pages in ${dist}.`); process.exit(2); }
  const findings = check(pages);
  if (json) fs.writeFileSync(json, JSON.stringify(findings, null, 1));
  console.log(report(findings, pages.size, examples));
  process.exitCode = findings.some((f) => f.severity === 'ERROR') ? 1 : 0;
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) main();
