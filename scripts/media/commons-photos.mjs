#!/usr/bin/env node
// One landscape or landmark photo per country, from Wikimedia Commons.
//
// Commons files each carry their own license, and a wrong photo on a country page
// is worse than none, so nothing goes live unchecked:
//   1. fetch    -> data/photos/candidates.json: for each country, the photo on its
//                  Wikidata item (P18) and the photo of its capital, keeping only
//                  JPEGs at least 1000 px wide under a license that allows commercial
//                  reuse (public domain, CC0, CC BY, CC BY-SA). A 400 px preview of
//                  each goes to media-review/ (not deployed) so a person can look.
//   2. publish  -> every country listed in data/photos/approved.json (after a person
//                  looked at the preview) gets 960 and 500 px copies (Wikimedia's standard thumbnail sizes) in
//                  public/media/photos/ and a row in data/media.json with the
//                  author, license and Commons link for the credit line.
//
//   npm run refresh:photos                  fetch + publish (needs Wikidata and Commons)
//   npm run refresh:photos -- --publish     publish only
//
// Runs in the "Refresh photos" GitHub Action; the cloud container cannot reach Wikimedia.

import fs from 'node:fs';
import path from 'node:path';
import { getJson, entities, entityByIso3, writeJson, TODAY, ROOT } from '../refresh/lib.mjs';

const UA = { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' };
const DIR = path.join(ROOT, 'data/photos');
const REVIEW = path.join(ROOT, 'media-review/photos');
const OUT = path.join(ROOT, 'public/media/photos');
// Places whose ISO code is shared or missing, by Wikidata item.
const EXTRA_QID = {
  svalbard: 'Q25231', 'jan-mayen': 'Q14056', 'west-bank': 'Q36678', 'gaza-strip': 'Q39760', kosovo: 'Q1246',
  akrotiri: 'Q37362', dhekelia: 'Q37362', 'clipperton-island': 'Q161258', 'navassa-island': 'Q25359', 'wake-island': 'Q43296',
  'ashmore-and-cartier-islands': 'Q133888', 'coral-sea-islands': 'Q172216', 'spratly-islands': 'Q215664', 'paracel-islands': 'Q274388',
  'european-union': 'Q458', 'pacific-ocean': 'Q98', 'atlantic-ocean': 'Q97', 'indian-ocean': 'Q1239', 'arctic-ocean': 'Q788', 'southern-ocean': 'Q7354',
};
const readJson = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d);

// Commons license code -> our license id. Ported versions (cc-by-sa-3.0-de) map to
// the base license; the exact license URL is kept on the row.
export function licenseId(code) {
  const c = String(code ?? '').toLowerCase().trim();
  if (c === 'cc0') return 'cc0-1.0';
  if (c === 'pd' || c.startsWith('pd-')) return 'public-domain';
  const m = c.match(/^cc-by(-sa)?-(2\.0|2\.5|3\.0|4\.0)(-[a-z]{2,})?$/);
  return m ? `cc-by${m[1] ?? ''}-${m[2]}` : null;
}

const strip = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const fileTitle = (url) => 'File:' + decodeURIComponent(url.split('/').pop()).replace(/_/g, ' ');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

async function sparql(q) {
  const url = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q);
  return (await getJson(url, { headers: { ...UA, accept: 'application/sparql-results+json' } })).results.bindings;
}

async function imageInfo(titles, width) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo'
      + `&iiprop=url|size|mime|extmetadata&iiurlwidth=${width}&titles=` + encodeURIComponent(batch.join('|'));
    const r = await getJson(url, { headers: UA });
    for (const p of r.query?.pages ?? []) if (p.imageinfo?.[0]) out.set(p.title, p.imageinfo[0]);
    for (const n of r.query?.normalized ?? []) if (out.has(n.to)) out.set(n.from, out.get(n.to));
  }
  return out;
}

// Files in Commons' reviewed "Quality images of X" and "Featured pictures of X"
// categories; a category that doesn't exist just returns nothing.
async function categoryFiles(cat, limit = 6) {
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&list=categorymembers'
    + `&cmtype=file&cmlimit=${limit}&cmsort=timestamp&cmdir=desc&cmtitle=` + encodeURIComponent('Category:' + cat);
  return ((await getJson(url, { headers: UA })).query?.categorymembers ?? []).map((m) => m.title);
}

async function download(url, file) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(await res.arrayBuffer())); return; }
    await new Promise((r) => setTimeout(r, 3000 * 2 ** i));
  }
  throw new Error(`download failed: ${url}`);
}

const meta = (info) => {
  const x = info.extmetadata ?? {};
  return {
    license_code: x.License?.value ?? null,
    license_name: x.LicenseShortName?.value ?? null,
    license_url: x.LicenseUrl?.value ?? null,
    artist: strip(x.Artist?.value) || null,
    credit: strip(x.Credit?.value) || null,
    description: strip(x.ImageDescription?.value).slice(0, 300) || null,
    restrictions: x.Restrictions?.value || null,
  };
};

async function fetchCandidates() {
  // Only places without an approved photo are looked up (pass --all to look up every place).
  const approved = readJson(path.join(DIR, 'approved.json'), {});
  const targets = new Set(entities.map((e) => e.id).filter((id) => process.argv.includes('--all') || !approved[id]));
  const qidOf = new Map(Object.entries(EXTRA_QID).filter(([id]) => targets.has(id)));
  const codes = [...entityByIso3].filter(([, id]) => targets.has(id)).map(([c]) => c);
  for (let i = 0; i < codes.length; i += 60) {
    for (const b of await sparql(`SELECT ?iso3 ?country WHERE { VALUES ?iso3 { ${codes.slice(i, i + 60).map((c) => `"${c}"`).join(' ')} } ?country wdt:P298 ?iso3 . FILTER NOT EXISTS { ?country wdt:P576 ?d } }`)) {
      qidOf.set(entityByIso3.get(b.iso3.value), b.country.value.split('/').pop());
    }
  }
  const idOfQid = new Map([...qidOf].map(([id, q]) => [q, id]));
  const qids = [...idOfQid.keys()];
  const rows = [];
  // Candidates: the place's own photo, its capital's, and photos of its UNESCO World
  // Heritage sites (Q9259) and national parks (Q46169).
  for (let i = 0; i < qids.length; i += 30) {
    rows.push(...await sparql(`
SELECT ?country ?from ?label ?img WHERE {
  VALUES ?country { ${qids.slice(i, i + 30).map((q) => `wd:${q}`).join(' ')} }
  {
    ?country wdt:P18 ?img . BIND("country" AS ?from) BIND("" AS ?label)
  } UNION {
    ?country wdt:P36 ?cap . ?cap wdt:P18 ?img . ?cap rdfs:label ?label . FILTER(LANG(?label) = "en") BIND("capital" AS ?from)
  } UNION {
    ?site wdt:P17 ?country ; wdt:P1435 wd:Q9259 ; wdt:P18 ?img ; rdfs:label ?label . FILTER(LANG(?label) = "en") BIND("world heritage site" AS ?from)
  } UNION {
    ?site wdt:P17 ?country ; wdt:P31 wd:Q46169 ; wdt:P18 ?img ; rdfs:label ?label . FILTER(LANG(?label) = "en") BIND("national park" AS ?from)
  }
}`));
  }
  const byEntity = new Map();
  const add = (id, title, from) => {
    const list = byEntity.get(id) ?? [];
    if (list.length < (from.startsWith('commons') ? 16 : 10) && !list.some((c) => c.file === title)) list.push({ file: title, from });
    byEntity.set(id, list);
  };
  const order = { country: 0, capital: 1, 'world heritage site': 2, 'national park': 3 };
  rows.sort((a, b) => order[a.from.value] - order[b.from.value]);
  for (const b of rows) {
    const id = idOfQid.get(b.country.value.split('/').pop());
    if (id) add(id, fileTitle(b.img.value), b.label?.value ? `${b.from.value}: ${b.label.value}` : b.from.value);
  }
  // Places with few Wikidata photos (or whose sites are filed under another state,
  // like the Kingdom of the Netherlands) also get Commons' reviewed pictures.
  for (const id of targets) {
    const name = entities.find((e) => e.id === id).name;
    for (const kind of ['Quality images', 'Featured pictures']) {
      for (const cat of [`${kind} of ${name}`, `${kind} of the ${name}`]) {
        for (const t of await categoryFiles(cat)) add(id, t, `commons: ${cat}`);
      }
    }
  }
  const titles = [...new Set([...byEntity.values()].flat().map((c) => c.file))];
  const info = await imageInfo(titles, 330);

  const candidates = {};
  fs.rmSync(REVIEW, { recursive: true, force: true });
  for (const [id, list] of [...byEntity].sort()) {
    const ok = [];
    for (const c of list) {
      const i = info.get(c.file);
      if (!i) continue;
      const m = meta(i);
      const lic = licenseId(m.license_code);
      const why = i.mime !== 'image/jpeg' ? `not a photo (${i.mime})` : i.width < 1000 ? `too small (${i.width}px)` : !lic ? `license not cleared (${m.license_name ?? m.license_code ?? 'none'})` : null;
      if (why) { ok.push({ ...c, rejected: why }); continue; }
      const preview = `media-review/photos/${id}--${slug(c.file.slice(5))}.jpg`;
      await download(i.thumburl, path.join(ROOT, preview));
      ok.push({ ...c, license_id: lic, ...m, width: i.width, height: i.height, page: i.descriptionurl, preview });
    }
    candidates[id] = ok;
  }
  writeJson('data/photos/candidates.json', candidates);
  const usable = Object.values(candidates).filter((l) => l.some((c) => !c.rejected)).length;
  console.log(`photos: ${titles.length} files looked up, ${usable} countries have a usable candidate`);
}

async function publish() {
  const approved = readJson(path.join(DIR, 'approved.json'), {});
  const manifestFile = path.join(ROOT, 'data/media.json');
  const manifest = readJson(manifestFile, []).filter((m) => m.kind !== 'photo');
  const byId = new Map(entities.map((e) => [e.id, e]));
  const titles = Object.values(approved).map((a) => a.file);
  const big = await imageInfo(titles, 960);
  const small = await imageInfo(titles, 500);
  const keepFiles = new Set();
  const published = readJson(path.join(DIR, 'published.json'), {});
  for (const [id, a] of Object.entries(approved)) {
    const i = big.get(a.file), s = small.get(a.file);
    if (!byId.has(id) || !i || !s) { console.warn(`photo: skipped ${id} (${a.file})`); continue; }
    const m = meta(i);
    const lic = licenseId(m.license_code);
    if (!lic) { console.warn(`photo: ${id} license changed to ${m.license_name}; not published`); continue; }
    const creator = a.creator ?? m.artist ?? m.credit;
    // CC BY and CC BY-SA need a named author; set "creator" in approved.json if Commons lacks one.
    if (!creator && lic.startsWith('cc-by')) { console.warn(`photo: ${id} has no author to credit; not published`); continue; }
    // Descriptive file names for image search: <country>-<caption>.webp. The Action
    // downloads JPEGs; scripts/media/optimize-photos.py turns them into WebP.
    const base = `${id}-${slug(a.caption ?? '')}`.replace(/-+$/, '');
    const unchanged = a.file === published[id];
    let ext = 'webp';
    for (const [suffix, info] of [['', i], ['-500', s]]) {
      const webp = `${base}${suffix}.webp`, jpg = `${base}${suffix}.jpg`;
      if (unchanged && fs.existsSync(path.join(OUT, webp))) { keepFiles.add(webp); continue; }
      await download(info.thumburl, path.join(OUT, jpg));
      keepFiles.add(jpg);
      ext = 'jpg';
    }
    manifest.push({
      entity_id: id, kind: 'photo', path: `/media/photos/${base}.${ext}`, path_small: `/media/photos/${base}-500.${ext}`,
      width: i.thumbwidth, height: i.thumbheight, alt: a.alt, caption: a.caption,
      creator: creator ?? 'Unknown author', source_url: i.descriptionurl,
      license_id: lic, license_name: m.license_name, license_url: m.license_url,
      retrieved: TODAY, checked: a.checked,
    });
  }
  if (fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) if (!keepFiles.has(f)) fs.rmSync(path.join(OUT, f));
  manifest.sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.kind.localeCompare(b.kind));
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
  writeJson('data/photos/published.json', Object.fromEntries(Object.entries(approved).map(([id, a]) => [id, a.file])));
  console.log(`photos: ${keepFiles.size / 2} published`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const publishOnly = process.argv.includes('--publish');
  (async () => {
    if (!publishOnly) await fetchCandidates();
    await publish();
  })().catch((err) => { console.error(err); process.exit(1); });
}
