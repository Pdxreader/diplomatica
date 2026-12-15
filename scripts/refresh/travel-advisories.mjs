#!/usr/bin/env node
// Refreshes the government travel advisories, one dataset per issuer:
//   datasets/us-state-travel  US State Department levels (public domain)
//   datasets/uk-fcdo-travel   UK FCDO travel advice warnings (Open Government Licence v3.0)
//   datasets/ca-travel-advice Global Affairs Canada risk levels (Open Government Licence – Canada)
//   datasets/jp-mofa-anzen    Japan MOFA danger levels (MOFA open data terms, CC BY 4.0 compatible)
//   datasets/nl-reisadvies    Netherlands colour codes (CC0)
// They change several times a week, so the "Travel advisories" workflow runs this daily,
// then scripts/build-advisories.mjs adds changes to the history and the consensus level.
// One failing issuer does not stop the others; an issuer that returns too few places
// keeps its old files.
//
//   npm run refresh:travel
import fs from 'node:fs';
import path from 'node:path';
import { getJson, writeObservations, entities, entityByIso3, TODAY, longDate, ROOT } from './lib.mjs';

// Newer issuers keep source.json and fields.json in scripts/refresh/advisory-meta/ and copy
// them in on their first successful run, so a dataset never exists without observations.
function ensureMeta(id) {
  const from = path.join(ROOT, 'scripts/refresh/advisory-meta', id);
  if (!fs.existsSync(from)) return;
  for (const f of ['source.json', 'fields.json']) {
    const to = path.join(ROOT, 'datasets', id, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (!fs.existsSync(to)) fs.copyFileSync(path.join(from, f), to);
  }
}

const byGec = new Map(entities.filter((e) => e.gec).map((e) => [e.gec, e.id]));
const ids = new Set(entities.map((e) => e.id));
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const LEVEL = { 1: 'Exercise normal precautions', 2: 'Exercise increased caution', 3: 'Reconsider travel', 4: 'Do not travel' };

// ---- US State Department: one advisory per country, keyed by GEC (FIPS) code. ----
async function us() {
  const res = await fetch('https://cadataapi.state.gov/api/TravelAdvisories', { headers: { accept: 'application/json', 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' } });
  if (!res.ok) throw new Error(`State Department API ${res.status}`);
  const text = await res.text();
  const items = text.trim().startsWith('[') ? JSON.parse(text) : parseXml(text);
  const rows = new Map();
  for (const it of items) {
    const codes = [].concat(it.Category ?? []).flat();
    const m = String(it.Title ?? '').match(/Level (\d)\s*:\s*(.+)$/i);
    if (!m) continue;
    const level = +m[1];
    // The first paragraph names the reasons: "Reconsider travel to Guatemala due to crime and terrorism."
    const first = strip(String(it.Summary ?? '').split(/<\/p>/i)[0]);
    const why = first.match(/\bdue to (.+?)(?:\.|$)/i)?.[1];
    const date = String(it.Updated ?? it.Published ?? '').slice(0, 10);
    for (const c of codes) {
      const id = byGec.get(c);
      if (!id) continue;
      const base = { entity_id: id, period: date, as_of: date, source_id: 'us-state-travel', license_id: 'public-domain-us-gov', method: 'reported', retrieved_at: TODAY,
        release: `${String(it.Title).split(' - ')[0].replace(/\s*Travel Advisory\s*$/i, '')} travel advisory, issued or updated ${longDate(date)}`, url: it.Link };
      rows.set(id, [{ ...base, field_key: 'travel.us_advisory_level', value: { text: `Level ${level}: ${LEVEL[level]}${why ? ` (due to ${why.trim().replace(/\s+,/g, ',')})` : ''}` }, value_num: level, unit: 'level (1-4)',
        note: 'US State Department advice for US citizens: Level 1 exercise normal precautions, 2 exercise increased caution, 3 reconsider travel, 4 do not travel. Some areas may carry a higher level than the country as a whole.' }]);
    }
  }
  return rows;
}
// Minimal reader for the API's XML (ArrayOfRss), in case it ignores the Accept header.
function parseXml(xml) {
  const tag = (s, t) => s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? '';
  const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  return [...xml.matchAll(/<Rss>([\s\S]*?)<\/Rss>/g)].map(([, s]) => ({
    Category: [...tag(s, 'Category').matchAll(/<d\d+p1:string>([^<]+)</g)].map((x) => x[1]),
    Title: unesc(tag(s, 'Title')), Summary: unesc(tag(s, 'Summary')), Link: unesc(tag(s, 'Link')), Updated: tag(s, 'Updated'), Published: tag(s, 'Published'),
  }));
}

// ---- UK FCDO: travel advice per country from the GOV.UK Content API. ----
const FCDO_SLUG = {
  'st-helena-ascension-and-tristan-da-cunha': ['saint-helena-ascension-and-tristan-da-cunha'], 'federated-states-of-micronesia': ['micronesia'], naoero: ['nauru'],
  palestine: ['west-bank', 'gaza-strip'], usa: ['united-states'], 'cote-d-ivoire': ['cote-divoire'], congo: ['republic-of-the-congo'], 'pitcairn-island': ['pitcairn-islands'],
  myanmar: ['burma'], macao: ['macau'], 'st-kitts-and-nevis': ['saint-kitts-and-nevis'], 'st-lucia': ['saint-lucia'], 'st-martin-and-st-barthelemy': ['saint-martin', 'saint-barthelemy'],
  'st-pierre-and-miquelon': ['saint-pierre-and-miquelon'], 'st-vincent-and-the-grenadines': ['saint-vincent-and-the-grenadines'], 'cook-islands-tokelau-and-niue': ['cook-islands', 'tokelau', 'niue'],
  'cape-verde': ['cabo-verde'],
};
const ALERT = [
  ['avoid_all_travel_to_whole_country', 4, 'The FCDO advises against all travel to the whole country.'],
  ['avoid_all_travel_to_parts', 3, 'The FCDO advises against all travel to parts of the country.'],
  ['avoid_all_but_essential_travel_to_whole_country', 3, 'The FCDO advises against all but essential travel to the whole country.'],
  ['avoid_all_but_essential_travel_to_parts', 2, 'The FCDO advises against all but essential travel to parts of the country.'],
];
async function uk() {
  const index = await getJson('https://www.gov.uk/api/content/foreign-travel-advice');
  const rows = new Map();
  for (const child of index.links?.children ?? []) {
    const slug = child.details?.country?.slug;
    const targets = (FCDO_SLUG[slug] ?? [slug]).filter((id) => ids.has(id));
    if (!targets.length) continue;
    const page = await getJson(`https://www.gov.uk/api/content/foreign-travel-advice/${slug}`);
    const alerts = page.details?.alert_status ?? [];
    const hit = ALERT.filter(([k]) => alerts.includes(k));
    const text = hit.length === 2 && hit[0][0] === 'avoid_all_travel_to_parts' && hit[1][0] === 'avoid_all_but_essential_travel_to_parts'
      ? 'The FCDO advises against all travel to parts of the country, and against all but essential travel to other parts.'
      : hit.length ? hit.map((h) => h[2]).join(' ') : 'No FCDO advice against travel. Check the full advice for local laws, entry requirements and risks.';
    const date = String(page.public_updated_at ?? child.public_updated_at ?? TODAY).slice(0, 10);
    const change = strip(page.details?.change_description ?? '');
    for (const id of targets) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.uk_fcdo_advice', period: date, as_of: date, source_id: 'uk-fcdo-travel', license_id: 'ogl-uk-3.0', method: 'reported', retrieved_at: TODAY,
        value: { text }, value_num: Math.max(0, ...hit.map((h) => h[1])), unit: 'warning level (0-4)',
        note: change ? `Latest FCDO update (${longDate(date)}): ${change}` : null,
        release: `FCDO travel advice: ${page.title ?? child.title}, updated ${longDate(date)}`, url: `https://www.gov.uk/foreign-travel-advice/${slug}`,
      }]);
    }
    await new Promise((r) => setTimeout(r, 150)); // be polite to GOV.UK
  }
  return rows;
}

// ---- Canada: Global Affairs Canada, one JSON file for every destination. ----
// advisory-state: 0 normal security precautions, 1 high degree of caution,
// 2 avoid non-essential travel, 3 avoid all travel. has-regional-advisory: parts differ.
const byIso2 = new Map();
for (const e of entities) if (e.iso2) byIso2.set(e.iso2, [...(byIso2.get(e.iso2) ?? []), e.id]);
const CA_LEVEL = ['Take normal security precautions', 'Exercise a high degree of caution', 'Avoid non-essential travel', 'Avoid all travel'];
async function ca() {
  const body = await getJson('https://www.international.gc.ca/opendata/data/v2/countries');
  const rows = new Map();
  for (const [code, c] of Object.entries(body.data ?? {})) {
    const iso = String(c['country-iso'] ?? code).toUpperCase();
    const level = Number(c['advisory-state']);
    if (!(level >= 0 && level <= 3)) continue;
    const regional = Number(c['has-regional-advisory']) === 1;
    const date = String(c['date-published']?.date ?? '').slice(0, 10) || TODAY;
    const slug = c.eng?.['url-slug'];
    for (const id of (iso === 'PS' ? ['west-bank', 'gaza-strip'] : byIso2.get(iso) ?? []).filter((x) => ids.has(x))) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.ca_advisory_level', period: date, as_of: date, source_id: 'ca-travel-advice', license_id: 'ogl-canada-2.0', method: 'reported', retrieved_at: TODAY,
        value: { text: `${CA_LEVEL[level]}${regional ? ' (with regional advisories)' : ''}` }, value_num: level, unit: 'level (0-3)',
        note: 'Government of Canada risk level for Canadians: 0 take normal security precautions, 1 exercise a high degree of caution, 2 avoid non-essential travel, 3 avoid all travel. "Regional advisories" means some areas carry a different level.',
        release: `Travel advice and advisories: ${c['country-eng'] ?? c.eng?.name ?? iso}, updated ${longDate(date)}`,
        url: slug ? `https://travel.gc.ca/destinations/${slug}` : 'https://travel.gc.ca/travelling/advisories',
        regional,
      }]);
    }
  }
  return rows;
}

// ---- Japan: MOFA Overseas Safety Information open data (XML). ----
// Each country file flags which danger levels (1-4) are in force anywhere in the country:
// 1 十分注意 exercise caution, 2 不要不急の渡航は止めてください avoid non-essential travel,
// 3 渡航は止めてください (渡航中止勧告) do not travel, 4 退避してください (退避勧告) evacuate.
// The country list comes from the all-regions file; names are matched to our places in Japanese.
const JP_LEVEL = ['No danger level', 'Level 1: exercise caution', 'Level 2: avoid non-essential travel', 'Level 3: do not travel', 'Level 4: evacuate and do not travel'];
const JP_ALIAS = {
  英国: ['united-kingdom'], 米国: ['united-states'], アメリカ: ['united-states'], 韓国: ['south-korea'], 大韓民国: ['south-korea'], 北朝鮮: ['north-korea'],
  コンゴ民主共和国: ['democratic-republic-of-the-congo'], コンゴ共和国: ['republic-of-the-congo'], 香港: ['hong-kong'], マカオ: ['macau'], ミャンマー: ['burma'],
  パレスチナ: ['west-bank', 'gaza-strip'], コートジボワール: ['cote-divoire'], バチカン: ['holy-see'], ミクロネシア: ['micronesia'], セントクリストファー・ネービス: ['saint-kitts-and-nevis'],
  ドミニカ国: ['dominica'], ドミニカ共和国: ['dominican-republic'], 中国: ['china'], 台湾: ['taiwan'], ロシア: ['russia'], ベラルーシ: ['belarus'], カーボヴェルデ: ['cabo-verde'],
  東ティモール: ['timor-leste'], エスワティニ: ['eswatini'], 北マケドニア: ['north-macedonia'], チェコ: ['czechia'], ボスニア・ヘルツェゴビナ: ['bosnia-and-herzegovina'],
  サントメ・プリンシペ: ['sao-tome-and-principe'], 南アフリカ共和国: ['south-africa'], サモア独立国: ['samoa'], 米領サモア: ['american-samoa'], タヒチ: ['french-polynesia'],
  北マケドニア共和国: ['north-macedonia'], 中央アフリカ: ['central-african-republic'], 北マリアナ諸島: ['northern-mariana-islands'], 米領バージン諸島: ['virgin-islands'], セントビンセント: ['saint-vincent-and-the-grenadines'], トリニダード・トバゴ: ['trinidad-and-tobago'],
};
const jpNorm = (s) => String(s ?? '').normalize('NFKC').replace(/[・\s　]/g, '').replace(/ヴェ/g, 'ベ').replace(/ヴィ/g, 'ビ').replace(/ヴ/g, 'ブ');
const JP_NAMES = (() => {
  const dn = new Intl.DisplayNames(['ja'], { type: 'region' });
  const m = new Map(Object.entries(JP_ALIAS).map(([k, v]) => [jpNorm(k), v]));
  for (const e of entities) {
    if (!e.iso2 || !/^[A-Z]{2}$/.test(e.iso2) || e.iso2 === 'PS') continue;
    let n;
    try { n = dn.of(e.iso2); } catch { continue; }
    const k = jpNorm(n);
    if (n && n !== e.iso2 && !m.has(k)) m.set(k, [e.id]);
  }
  return m;
})();
// MOFA names can hold alternates and a territory note: "英国／イギリス／…", "アメリカ合衆国／米国（グアム）",
// "サモア（米領）". Try the whole name, then the note in brackets, then each alternate without the note.
function jpTargets(name) {
  const special = { 'サモア（米領）': '米領サモア', 'バージン諸島（米国領）': '米領バージン諸島' };
  const notes = [...name.matchAll(/（([^）]*)）/g)].map((m) => m[1]);
  const parts = name.split('／').map((x) => x.replace(/（[^）]*）/g, ''));
  for (const c of [special[name], name, ...notes, ...parts]) {
    const hit = c && JP_NAMES.get(jpNorm(c));
    if (hit) return hit;
  }
  return [];
}
const xmlTag = (s, t) => s.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`))?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim() ?? '';
async function fetchText(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' } });
      if (res.ok) return await res.text();
      if (res.status === 404) return null;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 1500 * 2 ** i));
  }
  throw new Error(`could not fetch ${url}`);
}
async function jp() {
  const BASE = 'https://www.ezairyu.mofa.go.jp/opendata';
  const all = await fetchText(`${BASE}/area/00A.xml`);
  if (!all) throw new Error('MOFA all-regions file missing');
  const countries = new Map();
  for (const [, block] of all.matchAll(/<country(?:\s[^>]*)?>([\s\S]*?)<\/country>/g)) {
    const cd = xmlTag(block, 'cd'), name = xmlTag(block, 'name');
    if (/^\d{4}$/.test(cd) && name) countries.set(cd, name);
  }
  const rows = new Map(), unmatched = [];
  const flag = (x) => /^(1|y|yes|true)$/i.test(x);
  for (const [cd, name] of countries) {
    if (/ハワイ/.test(name)) continue; // Hawaii has its own file; the mainland US file (1000) stands for the US
    const targets = jpTargets(name).filter((x) => ids.has(x));
    if (!targets.length) { unmatched.push(`${cd} ${name}`); continue; }
    const xml = await fetchText(`${BASE}/country/${cd}A.xml`);
    await new Promise((r) => setTimeout(r, 120)); // be polite to MOFA
    if (!xml) continue;
    const levels = [1, 2, 3, 4].filter((n) => flag(xmlTag(xml, `riskLevel${n}`)));
    const level = Math.max(0, ...levels);
    // Several levels, or a level that names only some areas (riskSubText without 全土, "whole country").
    const sub = xmlTag(xml, 'riskSubText');
    const regional = levels.length > 1 || (level > 0 && !!sub && !/全土/.test(sub));
    const stamp = (xmlTag(xml, 'riskLeaveDate') || xml.match(/lastModified="([^"]+)"/)?.[1] || '').replace(/\//g, '-').slice(0, 10);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(stamp) ? stamp : TODAY;
    const lead = xmlTag(xml, 'riskTitle');
    for (const id of targets) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.jp_danger_level', period: date, as_of: date, source_id: 'jp-mofa-anzen', license_id: 'mofa-japan-opendata', method: 'reported', retrieved_at: TODAY,
        value: { text: `${JP_LEVEL[level]}${regional ? ' (highest level; other areas lower)' : ''}` }, value_num: level, unit: 'level (0-4)',
        note: 'Japan Ministry of Foreign Affairs danger level for Japanese travellers, the highest in force anywhere in the country: 1 exercise caution, 2 avoid non-essential travel, 3 do not travel, 4 evacuate. 0 means no danger level is issued. Processed by Diplomatica from 外務省 海外安全情報オープンデータ.',
        release: `外務省 海外安全情報 (${name})${lead ? `: ${lead}` : ''}, ${longDate(date)}`,
        url: /^https?:\/\//.test(xmlTag(xml, 'riskUrl')) ? xmlTag(xml, 'riskUrl') : 'https://www.anzen.mofa.go.jp/',
        regional,
      }]);
    }
  }
  if (unmatched.length) console.log(`Japan MOFA: ${unmatched.length} names not matched: ${unmatched.join(', ')}`);
  return rows;
}

// ---- Netherlands: Nederland Wereldwijd open data API (CC0). ----
// The colour code is only in the introduction text ("De kleurcode van het reisadvies ...
// is oranje voor ..."; "Voor de rest van ... geldt kleurcode geel"). We keep the highest
// colour named and note when parts of the country differ.
const NL_COLOURS = { groen: 1, geel: 2, oranje: 3, rood: 4 };
const NL_TEXT = ['', 'Green: no special safety risks', 'Yellow: safety risks, pay attention', 'Orange: only necessary travel', 'Red: do not travel'];
function nlColours(intro) {
  const text = strip(intro);
  const found = [];
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (!/kleurcode/i.test(sentence)) continue;
    for (const m of sentence.matchAll(/\b(groen|geel|oranje|rood)\b/gi)) found.push(NL_COLOURS[m[1].toLowerCase()]);
  }
  return found;
}
async function nl() {
  const rows = new Map();
  const items = [];
  for (let offset = 0; offset < 2000; offset += 200) {
    const page = await getJson(`https://opendata.nederlandwereldwijd.nl/v2/sources/nederlandwereldwijd/infotypes/traveladvice?output=json&rows=200&offset=${offset}`);
    const list = Array.isArray(page) ? page : page.documents ?? page.items ?? page.data ?? [];
    items.push(...list);
    if (list.length < 200) break;
  }
  for (const it of items) {
    const iso = String(it.isocode ?? it.id ?? '').toUpperCase();
    const colours = nlColours(it.introduction);
    if (!colours.length) continue;
    const level = Math.max(...colours);
    const regional = new Set(colours).size > 1;
    const date = String(it.lastmodified ?? it.modificationdate ?? TODAY).slice(0, 10);
    const targets = iso === 'PSE' ? ['west-bank', 'gaza-strip'] : [entityByIso3.get(iso)].filter(Boolean);
    for (const id of targets.filter((x) => ids.has(x))) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.nl_travel_colour', period: date, as_of: date, source_id: 'nl-reisadvies', license_id: 'cc0-1.0', method: 'reported', retrieved_at: TODAY,
        value: { text: `${NL_TEXT[level]}${regional ? ' (highest colour; other areas lower)' : ''}` }, value_num: level, unit: 'colour (1-4)',
        note: 'Netherlands Ministry of Foreign Affairs travel advice colour, the highest named for any part of the country: green (1) no special risks, yellow (2) pay attention, orange (3) only necessary travel, red (4) do not travel. Read from the advice text.',
        release: `${String(it.title ?? `Reisadvies ${it.location ?? iso}`).replace(/\s*\|.*$/, '')}, updated ${longDate(date)}`,
        url: it.canonical ?? 'https://www.nederlandwereldwijd.nl/reisadvies',
        regional,
      }]);
    }
  }
  return rows;
}

const ISSUERS = [
  ['US State Department', us, 'us-state-travel', 150], ['UK FCDO', uk, 'uk-fcdo-travel', 150],
  ['Canada (Global Affairs)', ca, 'ca-travel-advice', 150], ['Japan MOFA', jp, 'jp-mofa-anzen', 100], ['Netherlands (Nederland Wereldwijd)', nl, 'nl-reisadvies', 150],
];
const only = process.argv.slice(2);
let failed = 0;
for (const [name, fn, source, min] of ISSUERS.filter((x) => !only.length || only.includes(x[2]))) {
  try {
    const rows = await fn();
    if (rows.size < min) throw new Error(`only ${rows.size} places; not overwriting`);
    ensureMeta(source);
    // Each run keeps the latest advisory per place; history lives in git.
    const r = writeObservations(source, rows, { keyOf: (x) => x.field_key, preserve: ['retrieved_at'] });
    console.log(`${name}: ${r.entities} places, ${r.changed} changed`);
  } catch (err) {
    failed++;
    console.error(`${name}: ${err.message}`);
  }
}
process.exit(failed && failed === (only.length || ISSUERS.length) ? 1 : 0);
