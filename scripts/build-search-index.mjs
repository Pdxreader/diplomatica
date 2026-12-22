#!/usr/bin/env node
// Writes the site-search index after the Astro build: one JSON file per language
// (dist/search/{lang}.json) plus one shared airport list (dist/search/airports.json).
// The browser loads them only when someone opens search, so pages stay light.
//
// Pages come from the built HTML itself (every indexable page's <h1> and <title>), so
// a new page or section is searchable as soon as it is built, in its own language.
// Countries get their names, codes and capital from the data, and the key figures and
// leaders exactly as the country page shows them (with period, source and license), so
// a search for "Japan population" can answer with the cited figure.
//
// Cloudflare Pages Free allows 20,000 files; this adds ten.
import fs from 'node:fs';
import path from 'node:path';
import { getEntities, currentValue, getSources, getLicenses, flagEmoji } from '../src/lib/data.js';
import { strings, translatedLangs } from '../src/i18n/strings/index.js';
import { placeName, capitalName, headingName, formerNames } from '../src/i18n/names.js';
import { searchStrings } from '../src/i18n/search.js';

const DIST = path.join(process.cwd(), 'dist');
const OUT = path.join(DIST, 'search');
const LANGS = ['en', ...translatedLangs()];

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, ' ');
const text = (html) => decode(String(html ?? '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
// Flags and other emoji at the start of a heading ("🇯🇵 Japan Public Holidays") are decoration.
const stripEmoji = (s) => s.replace(/^[\p{Regional_Indicator}\p{Extended_Pictographic}️‍\s]+/u, '').trim();

// Every indexable HTML page: its path, language, heading and title.
const pages = [];
for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
  const html = fs.readFileSync(file, 'utf8');
  const head = html.slice(0, html.indexOf('</head>') + 1 || 6000);
  if (/<meta name="robots" content="noindex/.test(head)) continue;
  let p = '/' + path.relative(DIST, file).split(path.sep).join('/');
  if (!p.endsWith('/index.html')) continue; // 404.html and the like
  p = p.replace(/index\.html$/, '');
  const seg = p.split('/').filter(Boolean);
  const lang = LANGS.includes(seg[0]) && seg[0] !== 'en' ? seg[0] : 'en';
  const rest = lang === 'en' ? seg : seg.slice(1);
  const title = text((head.match(/<title>([\s\S]*?)<\/title>/) || [])[1]).replace(/\s*\|\s*Diplomatica\s*$/, '');
  const h1 = stripEmoji(text((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]));
  pages.push({ p, lang, rest, title, h1: h1 || title, html });
}
const byPath = new Map(pages.map((x) => [x.p, x]));

// Type of result, from the first path segment: decides the group a result shows in.
function typeOf(rest) {
  const [a, b, c] = rest;
  if (a === 'country' && c === 'security') return 'security';
  if (a === 'country') return b ? 'country' : null;
  if (a === 'rank' || a === 'field' || a === 'fields' || a === 'groups') return 'fact';
  if (a === 'currencies' || a === 'crypto' || a === 'finance') return 'money';
  if (a === 'airports') return 'airport';
  if (a === 'holidays') return 'holiday';
  if (a === 'teach') return 'teach';
  if (['security', 'sanctions', 'conflicts', 'risk', 'military-service'].includes(a)) return 'security';
  return 'guide';
}
const TYPE_CODE = { country: 'c', fact: 'f', money: 'm', airport: 'a', holiday: 'h', guide: 'g', teach: 't', security: 's' };

const licenses = getLicenses();
const sources = getSources();
const LICENSE_SHORT = { 'public-domain-us-gov': 'Public domain', 'public-domain': 'Public domain', 'cc0-1.0': 'CC0', 'cc-by-4.0': 'CC BY 4.0', 'cc-by-3.0-igo': 'CC BY 3.0 IGO', 'cc-by-sa-4.0': 'CC BY-SA 4.0', 'odbl-1.0': 'ODbL' };
const licenseShort = (id) => LICENSE_SHORT[id] ?? licenses.get(id)?.name ?? id;
const sourceShort = (id) => (id === 'cia-factbook-final' ? 'CIA World Factbook' : sources.get(id)?.short_name ?? sources.get(id)?.publisher ?? id);
// Period · source · license lines repeat across countries; each is stored once per file.
let metaTable, metaIndex, labelTable;
const metaId = (s) => { if (!metaIndex.has(s)) { metaIndex.set(s, metaTable.length); metaTable.push(s); } return metaIndex.get(s); };

// The key figures and leaders exactly as a country page shows them.
function countryFacts(page, id) {
  const html = page.html;
  const facts = [];
  const dl = html.match(/<dl class="facts">([\s\S]*?)<\/dl>/);
  if (dl) {
    for (const m of dl[1].matchAll(/<div class="fact"([^>]*)>([\s\S]*?)<\/dd><\/div>/g)) {
      const body = m[2];
      const key = (m[1].match(/id="([^"]+)"/) || body.match(/class="fact-val" href="#([^"]+)"/) || [])[1];
      if (!key) continue;
      const label = text((body.match(/<dt>([\s\S]*?)<\/dt>/) || [])[1]);
      const value = text((body.match(/class="fact-val"[^>]*>([\s\S]*?)<\/(?:a|span)>/) || [])[1]);
      // "2025 · World Bank · #12 of 196": keep period and source, drop the rank link.
      const yr = (body.match(/<span class="yr">([\s\S]*)<\/span>/) || [])[1] ?? '';
      const meta = text(yr.replace(/<a [^>]*href="[^"]*\/(rank|currencies)\/[\s\S]*?<\/a>/g, '')).replace(/(\s*·\s*)+$/, '').replace(/^(\s*·\s*)+/, '');
      const obs = currentValue(id, key);
      const lic = obs ? licenseShort(obs.license_id ?? sources.get(obs.source_id)?.license_id) : '';
      // The page leaves the Factbook unnamed beside a figure; search names it.
      const src = obs && !meta.includes(sourceShort(obs.source_id)) && !(obs.source_id !== 'cia-factbook-final' && meta.includes('·')) ? sourceShort(obs.source_id) : '';
      if (label && value) { labelTable[key] ??= label; facts.push([key, value, metaId([meta, src, lic].filter(Boolean).join(' · '))]); }
    }
  }
  const leaders = [];
  const ul = html.match(/<ul class="leader-list">([\s\S]*?)<\/ul>/);
  if (ul) for (const m of ul[1].matchAll(/<span class="role">([\s\S]*?)<\/span><span class="who">([\s\S]*?)<\/span><\/li>/g)) leaders.push([text(m[1]), text(m[2])]);
  const lobs = currentValue(id, 'government.leaders');
  const lsrc = lobs ? sources.get(lobs.source_id) : null;
  const lmeta = lobs ? metaId([lobs.period, sourceShort(lobs.source_id), licenseShort(lobs.license_id ?? lsrc?.license_id)].filter(Boolean).join(' · ')) : -1;
  return { facts, leaders, lmeta };
}

fs.mkdirSync(OUT, { recursive: true });
const sizes = {};
const EN_REGION = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
for (const lang of LANGS) {
  const S = lang === 'en' ? null : strings(lang);
  const prefix = lang === 'en' ? '' : `/${lang}`;
  metaTable = []; metaIndex = new Map(); labelTable = {};
  // Countries: names in this language plus English names, codes and capitals.
  const countries = getEntities().map((e) => {
    const p = `${prefix}/country/${e.id}/`;
    const page = byPath.get(p);
    const name = headingName(e, lang);
    const capital = lang === 'en' ? e.capital : capitalName(e, lang);
    // The common English name from Unicode CLDR too, so "Myanmar" finds Burma.
    const cldr = e.iso2 && e.iso2 !== 'XK' ? EN_REGION.of(e.iso2) : null;
    const aliases = [...new Set([e.name, placeName(e, lang), ...formerNames(e, lang), e.name_official, e.name_local, cldr, ...(cldr ? cldr.split(/ \(|\)/) : []), e.iso2, e.iso3, e.gec, capital, e.capital].map((x) => x?.trim()).filter((x) => x && x !== name))].join('|');
    const region = S ? S.regions[e.region_id] ?? e.region : e.region;
    const { facts, leaders, lmeta } = page ? countryFacts(page, e.id) : { facts: [], leaders: [], lmeta: -1 };
    return [e.id, name, p, flagEmoji(e.iso2) || '', region || '', aliases, facts, leaders, lmeta, e.kind === 'sovereign' ? 1 : 0];
  });
  // Pages in this language, then English-only pages that have no version in it.
  const list = [];
  for (const x of pages) {
    const t = typeOf(x.rest);
    if (!t || t === 'country') continue;
    if (x.lang === lang) list.push([TYPE_CODE[t], x.h1, x.p, x.title !== x.h1 ? x.title : '', 0]);
    else if (lang !== 'en' && x.lang === 'en' && !byPath.has(`${prefix}${x.p}`)) {
      // An English-only field page is still found by the field's name in this language.
      const label = (x.rest[0] === 'field' || x.rest[0] === 'rank') && S.fields[x.rest[1]];
      list.push([TYPE_CODE[t], x.h1, x.p, [x.title !== x.h1 ? x.title : '', label || ''].filter(Boolean).join(' · '), 1]);
    }
  }
  list.sort((a, b) => a[2].localeCompare(b[2]));
  const SS = searchStrings(lang);
  const index = {
    v: 1, lang,
    // Words a reader may type for a key figure or the leaders, in this language and English.
    words: { leaders: [...new Set([...SS.leaderWords, ...searchStrings('en').leaderWords])], facts: Object.fromEntries(Object.entries(SS.factWords).map(([k, w]) => [k, [...new Set([...w, ...searchStrings('en').factWords[k]])]])) },
    countries,
    meta: metaTable,
    labels: labelTable,
    pages: list,
  };
  const json = JSON.stringify(index);
  fs.writeFileSync(path.join(OUT, `${lang}.json`), json);
  sizes[lang] = Math.round(json.length / 1024);
}

// Airports with a code and scheduled flights, shared by every language (names are
// OurAirports' own). Each links to its row on the place's airports page.
const air = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'datasets/ourairports/airports.json'), 'utf8'));
const airports = [];
for (const [id, p] of Object.entries(air.places)) {
  for (const a of p.airports) {
    if (!a.iata || !(a.scheduled || a.type === 'large')) continue;
    airports.push([a.iata, a.icao ?? '', a.name, a.city ?? '', id, a.type === 'large' ? 1 : 0]);
  }
}
const airJson = JSON.stringify({ v: 1, source: 'OurAirports', license: 'Public domain', retrieved_at: air.retrieved_at, airports });
fs.writeFileSync(path.join(OUT, 'airports.json'), airJson);
sizes.airports = Math.round(airJson.length / 1024);
console.log(`dist/search written (KB): ${Object.entries(sizes).map(([k, v]) => `${k} ${v}`).join(', ')}`);
