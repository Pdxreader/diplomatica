#!/usr/bin/env node
// Compares two builds of the site and reports SEO-critical changes, page by page.
// Rules and severities are adapted from claude-seo's seo-drift skill (MIT, see ../LICENSE.txt),
// rewritten to read built HTML instead of fetching live pages, so it needs no network.
//
//   node seo-drift.mjs snapshot [dist] --out before.json
//   node seo-drift.mjs compare before.json after.json [--examples 5] [--json report.json]
//
// compare exits 1 when it finds a CRITICAL change, 2 on bad input.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const clean = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? '')]));

// The @type of every node, however deeply nested, so a dropped FAQPage or Dataset shows up.
function ldTypes(node, out = new Set()) {
  if (Array.isArray(node)) node.forEach((n) => ldTypes(n, out));
  else if (node && typeof node === 'object') {
    for (const t of [node['@type']].flat()) if (typeof t === 'string') out.add(t);
    Object.values(node).forEach((v) => ldTypes(v, out));
  }
  return out;
}

export function readPage(html) {
  const ld = [...html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const body = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|svg|template)\b[\s\S]*?<\/\1>/gi, ' ');
  const head = html.slice(0, html.search(/<\/head>/i) + 1 || undefined);
  const page = { title: clean(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''), description: '', canonical: '', robots: '', og: [], hreflang: [] };
  for (const [tag] of head.matchAll(/<(?:meta|link)\b[^>]*>/gi)) {
    const a = attrs(tag);
    const name = (a.name ?? a.property ?? '').toLowerCase();
    if (name === 'description') page.description = a.content ?? '';
    else if (name === 'robots') page.robots = (a.content ?? '').toLowerCase();
    else if (name.startsWith('og:')) page.og.push(name);
    if (a.rel?.toLowerCase() === 'canonical') page.canonical = a.href ?? '';
    if (a.rel?.toLowerCase() === 'alternate' && a.hreflang) page.hreflang.push(a.hreflang);
  }
  const headings = (n) => [...body.matchAll(new RegExp(`<h${n}\\b[^>]*>([\\s\\S]*?)</h${n}>`, 'gi'))].map((m) => clean(m[1]));
  const types = new Set();
  for (const block of ld) { try { ldTypes(JSON.parse(block), types); } catch { types.add('(invalid JSON-LD)'); } }
  return { ...page, og: [...new Set(page.og)].sort(), hreflang: [...new Set(page.hreflang)].sort(), h1: headings(1), h2: hash(headings(2).join('\n')), ld: [...types].sort(), ldHash: hash(ld.join('\n')), text: hash(clean(body)) };
}

const noindex = (robots) => /(^|[\s,;])(noindex|none)([\s,;]|$)/.test(robots.replace(/[\w-]+\s*:\s*[^,;\s]+/g, ''));

// How alike two headings are, 0 to 1 (Dice coefficient on letter pairs).
export function similarity(a, b) {
  const pairs = (s) => { const c = [...s.toLowerCase()]; return c.length < 2 ? c : c.slice(1).map((x, i) => c[i] + x); };
  const x = pairs(a); const y = pairs(b); const left = [...y]; let same = 0;
  for (const p of x) { const i = left.indexOf(p); if (i >= 0) { same += 1; left.splice(i, 1); } }
  return x.length + y.length ? (2 * same) / (x.length + y.length) : 1;
}

export function comparePage(a, b) {
  const out = [];
  const add = (severity, rule, from, to) => out.push({ severity, rule, from, to });
  const lost = (x, y) => x.filter((v) => !y.includes(v));
  if (a.ld.length && !b.ld.length) add('CRITICAL', 'structured data removed', a.ld.join(', '), '');
  else {
    if (!a.ld.includes('(invalid JSON-LD)') && b.ld.includes('(invalid JSON-LD)')) add('CRITICAL', 'structured data no longer parses', '', '');
    if (lost(a.ld, b.ld).length) add('WARNING', 'structured data type lost', lost(a.ld, b.ld).join(', '), '');
    else if (!a.ld.length && b.ld.length) add('INFO', 'structured data added', '', b.ld.join(', '));
    else if (a.ldHash !== b.ldHash) add('INFO', 'structured data values changed', a.ldHash, b.ldHash);
  }
  if (a.canonical && !b.canonical) add('CRITICAL', 'canonical removed', a.canonical, '');
  else if (a.canonical && a.canonical !== b.canonical) add('CRITICAL', 'canonical changed', a.canonical, b.canonical);
  if (!noindex(a.robots) && noindex(b.robots)) add('CRITICAL', 'noindex added', a.robots, b.robots);
  if (a.title && !b.title) add('CRITICAL', 'title removed', a.title, '');
  else if (a.title && a.title !== b.title) add('WARNING', 'title changed', a.title, b.title);
  if (a.h1[0] && !b.h1.length) add('CRITICAL', 'h1 removed', a.h1[0], '');
  else if (a.h1[0] && similarity(a.h1[0], b.h1[0]) < 0.5) add('CRITICAL', 'h1 mostly rewritten', a.h1[0], b.h1[0]);
  if (a.description && !b.description) add('WARNING', 'description removed', a.description, '');
  else if (a.description && a.description !== b.description) add('WARNING', 'description changed', a.description, b.description);
  if (lost(a.og, b.og).length) add('WARNING', 'share tag lost', lost(a.og, b.og).join(', '), '');
  if (lost(a.hreflang, b.hreflang).length) add('WARNING', 'hreflang language lost', lost(a.hreflang, b.hreflang).join(', '), '');
  if (a.h2 !== b.h2) add('INFO', 'section headings changed', '', '');
  if (a.text !== b.text) add('INFO', 'page text changed', '', '');
  return out;
}

export function compare(before, after) {
  const findings = [];
  for (const [url, a] of Object.entries(before)) {
    if (after[url]) for (const f of comparePage(a, after[url])) findings.push({ url, ...f });
    // A page that was already noindex costs no search traffic when it goes.
    else findings.push({ url, severity: noindex(a.robots) ? 'INFO' : 'CRITICAL', rule: 'page gone (check it redirects)', from: a.title, to: '' });
  }
  for (const url of Object.keys(after)) if (!before[url]) findings.push({ url, severity: 'INFO', rule: 'new page', from: '', to: after[url].title });
  return findings;
}

function snapshot(dist) {
  const pages = {};
  const walk = (dir) => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, d.name);
      if (d.isDirectory()) walk(file);
      else if (d.name.endsWith('.html')) pages[`/${path.relative(dist, file).split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1')}`] = readPage(fs.readFileSync(file, 'utf8'));
    }
  };
  walk(dist);
  return pages;
}

function report(findings, total, examples) {
  const lines = [`Compared ${total} pages.`];
  for (const severity of ['CRITICAL', 'WARNING', 'INFO']) {
    const rules = Map.groupBy(findings.filter((f) => f.severity === severity), (f) => f.rule);
    lines.push('', `${severity}: ${rules.size ? '' : 'none'}`);
    for (const [rule, hits] of [...rules].sort((x, y) => y[1].length - x[1].length)) {
      lines.push(`  ${rule}: ${hits.length} page${hits.length === 1 ? '' : 's'}`);
      for (const f of severity === 'INFO' ? [] : hits.slice(0, examples)) lines.push(`    ${f.url}${f.from || f.to ? `\n      was: ${f.from || '(none)'}\n      now: ${f.to || '(none)'}` : ''}`);
    }
  }
  return lines.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const out = opt('--out'); const json = opt('--json'); const examples = Number(opt('--examples') ?? 5);
  const [cmd, a, b] = args;
  const fail = (msg) => { console.error(msg); process.exit(2); };
  if (cmd === 'snapshot' && out) {
    const dist = a ?? 'dist';
    if (!fs.existsSync(dist)) fail(`${dist} does not exist. Run npm run build first.`);
    const pages = snapshot(dist);
    if (!Object.keys(pages).length) fail(`No HTML pages in ${dist}.`);
    fs.writeFileSync(out, JSON.stringify(pages));
    console.log(`Saved ${Object.keys(pages).length} pages to ${out}`);
  } else if (cmd === 'compare' && a && b) {
    const [before, after] = [a, b].map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
    const findings = compare(before, after);
    if (json) fs.writeFileSync(json, JSON.stringify(findings, null, 1));
    console.log(report(findings, Object.keys(before).length, examples));
    process.exitCode = findings.some((f) => f.severity === 'CRITICAL') ? 1 : 0;
  } else fail('Usage: seo-drift.mjs snapshot [dist] --out FILE | compare BEFORE AFTER [--examples N] [--json FILE]');
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) main();
