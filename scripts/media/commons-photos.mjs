#!/usr/bin/env node
// One landscape or landmark photo per country, from Wikimedia Commons.
//
// Commons files each carry their own license, and a wrong photo on a country page
// is worse than none, so nothing goes live unchecked:
//   1. fetch    -> data/photos/candidates.json: for each country, the photo on its
//                  Wikidata item (P18) and the photo of its capital, keeping only
//                  JPEGs at least 1200 px wide under a license that allows commercial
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
  const codes = [...entityByIso3.keys()];
  const rows = [];
  for (let i = 0; i < codes.length; i += 60) {
    rows.push(...await sparql(`
SELECT ?iso3 ?img ?capitalLabel ?capImg WHERE {
  VALUES ?iso3 { ${codes.slice(i, i + 60).map((c) => `"${c}"`).join(' ')} }
  ?country wdt:P298 ?iso3 .
  FILTER NOT EXISTS { ?country wdt:P576 ?dissolved }
  OPTIONAL { ?country wdt:P18 ?img }
  OPTIONAL { ?country wdt:P36 ?capital . ?capital wdt:P18 ?capImg }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`));
  }
  const byEntity = new Map();
  const add = (id, title, from) => {
    const list = byEntity.get(id) ?? [];
    if (!list.some((c) => c.file === title)) list.push({ file: title, from });
    byEntity.set(id, list);
  };
  for (const b of rows) {
    const id = entityByIso3.get(b.iso3.value);
    if (!id) continue;
    if (b.img) add(id, fileTitle(b.img.value), 'country');
    if (b.capImg) add(id, fileTitle(b.capImg.value), `capital: ${b.capitalLabel?.value ?? ''}`);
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
      const why = i.mime !== 'image/jpeg' ? `not a photo (${i.mime})` : i.width < 1200 ? `too small (${i.width}px)` : !lic ? `license not cleared (${m.license_name ?? m.license_code ?? 'none'})` : null;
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
