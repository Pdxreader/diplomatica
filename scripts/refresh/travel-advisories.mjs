#!/usr/bin/env node
// Refreshes the government travel advisories, one dataset per issuer:
//   datasets/us-state-travel  US State Department levels (public domain)
//   datasets/uk-fcdo-travel   UK FCDO travel advice warnings (Open Government Licence v3.0)
//   datasets/ca-travel-advice Global Affairs Canada risk levels (Open Government Licence – Canada)
//   datasets/jp-mofa-anzen    Japan MOFA danger levels (MOFA open data terms, CC BY 4.0 compatible)
//   datasets/nl-reisadvies    Netherlands colour codes (CC0)
//   datasets/nz-safetravel    New Zealand SafeTravel advice levels (CC BY 4.0)
//   datasets/ie-dfa-travel    Ireland DFA security status (DFA re-use terms: free re-use with acknowledgement)
//   datasets/fr-conseils-voyageurs  France vigilance colours (Licence Ouverte 2.0)
//   datasets/tw-boca-travel   Taiwan BOCA travel warning levels (Open Government Data License 1.0)
// Not added: Australia (Smartraveller needs DFAT consent for commercial reuse; asked
// 15 Dec 2026), Germany (Auswärtiges Amt terms bar paid products), South Korea (needs a
// registered data.go.kr key).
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
  let why = '';
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)', accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
      if (res.ok) return await res.text();
      if (res.status === 404) return null;
      why = `HTTP ${res.status}`;
    } catch (err) { why = err.cause?.code ?? err.message; }
    await new Promise((r) => setTimeout(r, 1500 * 2 ** i));
  }
  throw new Error(`could not fetch ${url} (${why})`);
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

// ---- Shared name matching for issuers that publish names or URL slugs, not codes. ----
// A name matches an entity's own name, or the region name ICU gives its ISO code in that
// language. Accents, case, punctuation and spacing are ignored. Aliases win.
const plain = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+/g, '');
function nameIndex(lang, aliases = {}) {
  const m = new Map();
  const dn = new Intl.DisplayNames([lang], { type: 'region' });
  const put = (k, v) => { const p = plain(k); if (p && !m.has(p)) m.set(p, v); };
  for (const [k, v] of Object.entries(aliases)) put(k, v);
  for (const e of entities) {
    if (lang === 'en') { put(e.name, [e.id]); put(e.id.replace(/-/g, ' '), [e.id]); }
    if (!e.iso2 || !/^[A-Z]{2}$/.test(e.iso2) || e.iso2 === 'PS') continue;
    try { const n = dn.of(e.iso2); if (n && n !== e.iso2) put(n, [e.id]); } catch { /* unknown code */ }
  }
  const look = (name) => (m.get(plain(name)) ?? []).filter((x) => ids.has(x));
  // The place whose name starts the text, longest name first ("印度-鄰近巴基斯坦地區" -> India).
  const keys = [...m.keys()].filter((k) => k.length >= 2).sort((a, b) => b.length - a.length);
  look.prefix = (text) => { const p = plain(text); const k = keys.find((x) => p.startsWith(x) && p.length > x.length); return k ? m.get(k).filter((x) => ids.has(x)) : []; };
  return look;
}
async function fetchHtml(url) { return fetchText(url); }

// ---- New Zealand: SafeTravel (MFAT), CC BY 4.0. ----
// The destinations page carries every place in one JSON attribute (data-content): ISO code,
// advice level and update date. Levels: normal = no advice level at this time, low = exercise
// normal safety and security precautions, medium = exercise increased caution, high = avoid
// non-essential travel, avoid = do not travel. This is the level for the country as a whole;
// some regions may carry a higher one (see the full advice).
const NZ_LEVEL = { normal: 0, low: 1, medium: 2, high: 3, avoid: 4 };
const NZ_TEXT = ['No advice level at this time', 'Exercise normal safety and security precautions', 'Exercise increased caution', 'Avoid non-essential travel', 'Do not travel'];
const NZ_MONTHS = Object.fromEntries(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'].map((m, i) => [m, String(i + 1).padStart(2, '0')]));
const dmyDate = (s) => { const m = String(s ?? '').trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/); return m && NZ_MONTHS[m[2].toLowerCase()] ? `${m[3]}-${NZ_MONTHS[m[2].toLowerCase()]}-${m[1].padStart(2, '0')}` : null; };
const unescHtml = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function nz() {
  const html = await fetchHtml('https://www.safetravel.govt.nz/destinations');
  const attr = [...html.matchAll(/data-content="([^"]*)"/g)].map((m) => unescHtml(m[1])).find((x) => x.includes('adviceLevels'));
  if (!attr) throw new Error('SafeTravel destinations data not found');
  const rows = new Map();
  const byName = nameIndex('en', { kosovo: ['kosovo'] });
  for (const d of JSON.parse(attr).data ?? []) {
    const level = NZ_LEVEL[d.adviceLevel];
    if (level === undefined) continue;
    const code = String(d.code ?? '').toUpperCase();
    // "Israel and the Occupied Palestinian Territories" is one page; its level is Israel's.
    const targets = code === 'IL' ? ['israel'] : code ? (byIso2.get(code) ?? []) : byName(d.link?.title);
    const date = dmyDate(d.updatedDate) ?? TODAY;
    const href = String(d.link?.href ?? '');
    for (const id of targets.filter((x) => ids.has(x))) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.nz_advice_level', period: date, as_of: date, source_id: 'nz-safetravel', license_id: 'cc-by-4.0', method: 'reported', retrieved_at: TODAY,
        value: { text: NZ_TEXT[level] }, value_num: level, unit: 'level (0-4)',
        note: 'New Zealand Ministry of Foreign Affairs and Trade (SafeTravel) advice level for the country as a whole: 1 exercise normal safety and security precautions, 2 exercise increased caution, 3 avoid non-essential travel, 4 do not travel; 0 means no advice level at this time. Some regions may carry a higher level.',
        release: `SafeTravel travel advice: ${d.link?.title ?? code}, updated ${longDate(date)}`,
        url: href.startsWith('/') ? `https://www.safetravel.govt.nz${href}` : 'https://www.safetravel.govt.nz/destinations',
        regional: false,
      }]);
    }
  }
  return rows;
}

// ---- Ireland: Department of Foreign Affairs travel advice (ireland.ie). ----
// Free re-use in any format with acknowledgement (DFA re-use terms). Each destination page
// shows a security status: normal precautions, high degree of caution, avoid non-essential
// travel or do not travel, as a CSS class on the status box.
const IE_ALIAS = {
  'great-britain': ['united-kingdom'], 'china-hong-kong-macao': ['hong-kong', 'macau'], palestine: ['west-bank', 'gaza-strip'], 'myanmar-burma': ['burma'],
  congo: ['republic-of-the-congo'], 'democratic-republic-of-congo': ['democratic-republic-of-the-congo'], 'democratic-republic-of-korea': ['north-korea'], 'republic-of-korea': ['south-korea'],
  'republic-of-the-gambia': ['the-gambia'], 'republic-of-north-macedonia': ['north-macedonia'], 'saint-tome-sao-tome-and-principe': ['sao-tome-and-principe'], 'slovak-republic-slovakia': ['slovakia'],
  'the-netherlands': ['netherlands'], 'united-states-of-america': ['united-states'], 'virgin-islands-uk': ['british-virgin-islands'], 'virgin-islands-us': ['virgin-islands'],
  'cote-divoire': ['cote-divoire'], 'federated-states-of-micronesia': ['micronesia'], 'russian-federation': ['russia'], 'brunei-darussalam': ['brunei'], 'cape-verde': ['cabo-verde'], 'czech-republic': ['czechia'], turkiye: ['turkey'],
};
const IE_LEVEL = [['normal-precautions', 1, 'Normal precautions'], ['high-degree-of-caution', 2, 'High degree of caution'], ['avoid-non-essential', 3, 'Avoid non-essential travel'], ['do-not-travel', 4, 'Do not travel']];
async function ie() {
  const BASE = 'https://www.ireland.ie/en/dfa/overseas-travel/advice/';
  const index = await fetchHtml(BASE);
  const slugs = [...new Set([...index.matchAll(/\/en\/dfa\/overseas-travel\/advice\/([a-z0-9-]+)\/?["']/g)].map((m) => m[1]))];
  const byName = nameIndex('en');
  const rows = new Map(), unmatched = [];
  for (const slug of slugs) {
    const targets = (IE_ALIAS[slug] ?? byName(slug.replace(/-/g, ' '))).filter((x) => ids.has(x));
    if (!targets.length) { unmatched.push(slug); continue; }
    const page = await fetchHtml(`${BASE}${slug}/`);
    await new Promise((r) => setTimeout(r, 150)); // be polite to ireland.ie
    if (!page) continue;
    const cls = page.match(/class="accordion_travel\s+([a-z-]+)/)?.[1] ?? '';
    const hit = IE_LEVEL.find(([k]) => cls.startsWith(k));
    if (!hit) continue;
    const date = dmyDate(page.match(/Updated on:\s*([^<]+)</)?.[1]) ?? TODAY;
    const title = strip(page.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? slug);
    for (const id of targets) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.ie_security_status', period: date, as_of: date, source_id: 'ie-dfa-travel', license_id: 'ie-dfa-reuse', method: 'reported', retrieved_at: TODAY,
        value: { text: hit[2] }, value_num: hit[1], unit: 'level (1-4)',
        note: 'Irish Department of Foreign Affairs security status for Irish citizens: 1 normal precautions, 2 high degree of caution, 3 avoid non-essential travel, 4 do not travel. Some areas may carry a higher status than the country as a whole.',
        release: `Department of Foreign Affairs travel advice: ${title}, updated ${longDate(date)}`,
        url: `${BASE}${slug}/`,
        regional: false,
      }]);
    }
  }
  if (unmatched.length) console.log(`Ireland DFA: ${unmatched.length} destinations not matched: ${unmatched.join(', ')}`);
  return rows;
}

// ---- France: Conseils aux voyageurs (diplomatie.gouv.fr), Licence Ouverte 2.0. ----
// Each country's security page lists its zones under headings: "Zones formellement
// déconseillées" (red), "Zones déconseillées sauf raison impérative" (orange) and "Zones à
// vigilance renforcée" (yellow); with none, the country is in "vigilance normale" (green),
// unless the text puts the whole country in vigilance renforcée. We keep the highest colour.
const FR_ALIAS = {
  'israel-palestine': ['israel', 'west-bank', 'gaza-strip'], birmanie: ['burma'], congo: ['republic-of-the-congo'], 'republique-democratique-du-congo': ['democratic-republic-of-the-congo'],
  'cote-d-ivoire': ['cote-divoire'], 'guinee-bissao': ['guinea-bissau'], 'cap-vert': ['cabo-verde'], 'coree-du-nord': ['north-korea'], 'coree-du-sud': ['south-korea'], macao: ['macau'],
  'timor-oriental': ['timor-leste'], 'republique-tcheque': ['czechia'], 'republique-des-palaos': ['palau'], 'iles-fidji': ['fiji'], 'iles-cook': ['cook-islands'], 'iles-salomon': ['solomon-islands'],
  'saint-christophe-et-nieves': ['saint-kitts-and-nevis'], salvador: ['el-salvador'], 'sainte-helene': ['saint-helena-ascension-and-tristan-da-cunha'], antarctique: ['antarctica'], 'etats-unis': ['united-states'],
  'macedoine-du-nord': ['north-macedonia'], bielorussie: ['belarus'], 'emirats-arabes-unis': ['united-arab-emirates'], 'arabie-saoudite': ['saudi-arabia'], 'hong-kong': ['hong-kong'],
};
const FR_TEXT = ['', 'Green: normal vigilance (vigilance normale)', 'Yellow: increased vigilance (vigilance renforcée)', 'Orange: advised against except for compelling reasons (déconseillé sauf raison impérative)', 'Red: formally advised against (formellement déconseillé)'];
const FR_ZONES = [[4, /zones?\s+formellement\s+d[ée]conseill[ée]es?/i], [3, /zones?\s+d[ée]conseill[ée]es?\s+sauf\s+raison\s+imp[ée]rative/i], [2, /zones?\s+(?:[àa]\s+)?vigilance\s+renforc[ée]e/i]];
function frLevels(section) {
  const heads = [...section.matchAll(/<h[2-6][^>]*>([\s\S]*?)<\/h[2-6]>/gi)].map((m) => strip(m[1]));
  const found = FR_ZONES.filter(([, re]) => heads.some((h) => re.test(h))).map(([n]) => n);
  const text = strip(section);
  if (!found.length) found.push(/(?:ensemble|totalit[ée]|l[’']int[ée]gralit[ée])\s+du\s+(?:pays|territoire)[^.]{0,80}vigilance\s+renforc[ée]e|territoire[^.]{0,60}plac[ée]\s+en\s+vigilance\s+renforc[ée]e/i.test(text) ? 2 : 1);
  const whole = /(?:ensemble|totalit[ée]|l[’']int[ée]gralit[ée])\s+du\s+(?:pays|territoire)|territoire[^.]{0,60}(?:est\s+)?(?:plac[ée]|class[ée])/i.test(text);
  const level = Math.max(...found);
  return { level, regional: found.length > 1 || (level > 1 && !whole) };
}
async function fr() {
  const BASE = 'https://www.diplomatie.gouv.fr';
  const index = await fetchHtml(`${BASE}/fr/conseils-aux-voyageurs`);
  const slugs = [...new Set([...index.matchAll(/\/fr\/information-par-pays\/([a-z0-9-]+)\/dernieres-minutes-et-alertes/g)].map((m) => m[1]))];
  const byName = nameIndex('fr');
  const rows = new Map(), unmatched = [];
  for (const slug of slugs) {
    const targets = (FR_ALIAS[slug] ?? byName(slug.replace(/-/g, ' '))).filter((x) => ids.has(x));
    if (!targets.length) { unmatched.push(slug); continue; }
    const url = `${BASE}/fr/information-par-pays/${slug}/conseils-aux-voyageurs-securite`;
    const page = await fetchHtml(url);
    await new Promise((r) => setTimeout(r, 150)); // be polite to diplomatie.gouv.fr
    if (!page) continue;
    const start = page.search(/>\s*Zones de vigilance\s*</i);
    if (start < 0) continue;
    const endRel = page.slice(start).search(/>\s*Risques encourus/i);
    const section = page.slice(start, endRel > 0 ? start + endRel : start + 40000);
    const { level, regional } = frLevels(section);
    const d = strip(section).match(/actualisation le (\d{2})\/(\d{2})\/(\d{4})/) ?? strip(page).match(/mise à jour le\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/);
    const date = d ? `${d[3]}-${d[2]}-${d[1]}` : TODAY;
    const name = strip(page.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? slug);
    for (const id of targets) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.fr_vigilance_colour', period: date, as_of: date, source_id: 'fr-conseils-voyageurs', license_id: 'etalab-2.0', method: 'reported', retrieved_at: TODAY,
        value: { text: `${FR_TEXT[level]}${regional ? ' (highest colour; other areas lower)' : ''}` }, value_num: level, unit: 'colour (1-4)',
        note: 'French Ministry for Europe and Foreign Affairs vigilance colour, the highest for any zone of the country: green (1) normal vigilance, yellow (2) increased vigilance, orange (3) advised against except for compelling reasons, red (4) formally advised against. Read from the zone headings of the Conseils aux voyageurs security page by Diplomatica.',
        release: `Conseils aux voyageurs, ${name}: sécurité, mis à jour le ${longDate(date)}`,
        url,
        regional,
      }]);
    }
  }
  if (unmatched.length) console.log(`France MEAE: ${unmatched.length} destinations not matched: ${unmatched.join(', ')}`);
  return rows;
}

// ---- Taiwan: Bureau of Consular Affairs travel warnings (RSS), OGDL-Taiwan 1.0. ----
// Item titles read "第二級：黃色注意 - 瓜地馬拉 - Guatemala" (level, Chinese name, English name);
// area warnings add the area: "第四級：紅色儘速離境 - 埃及 - 西奈半島 - Egypt - Sinai".
// 1 grey 提醒 reminder, 2 yellow 注意 caution, 3 orange 避免前往 avoid travel, 4 red 儘速離境
// leave as soon as possible; 未發布旅遊警示分級 means no level. We keep the highest level for any
// part of a country and note when an area differs. Area items without the country's name in
// front are not matched.
const TW_LEVEL = { 一: 1, 二: 2, 三: 3, 四: 4 };
const TW_TEXT = ['No travel warning level', 'Level 1 grey: reminder (灰色提醒)', 'Level 2 yellow: caution (黃色注意)', 'Level 3 orange: avoid travel (橙色避免前往)', 'Level 4 red: leave as soon as possible (紅色儘速離境)'];
const TW_ALIAS = {
  美國: ['united-states'], 英國: ['united-kingdom'], 韓國: ['south-korea'], 北韓: ['north-korea'], 緬甸: ['burma'], 寮國: ['laos'], 約旦河西岸地區: ['west-bank'], 加薩走廊: ['gaza-strip'],
  剛果民主共和國: ['democratic-republic-of-the-congo'], 剛果共和國: ['republic-of-the-congo'], 象牙海岸: ['cote-divoire'], 維德角: ['cabo-verde'], 東帝汶: ['timor-leste'], 教廷: ['holy-see'],
  諾埃羅共和國: ['nauru'], 法屬玻里尼西亞大溪地: ['french-polynesia'], 史瓦帝尼王國原史瓦濟蘭王國: ['eswatini'], 多米尼克共和國: ['dominica'], 多米尼克: ['dominica'], 多明尼加: ['dominican-republic'],
  美屬北馬利安納群島邦: ['northern-mariana-islands'], 美屬維京群島: ['virgin-islands'], 維京群島英國海外領地: ['british-virgin-islands'], 土克凱可群島英國海外領地: ['turks-and-caicos-islands'],
  密克羅尼西亞聯邦: ['micronesia'], 聖馬丁: ['saint-martin'], 法屬聖巴瑟米: ['saint-barthelemy'], 荷屬古拉索: ['curacao'], 荷屬阿魯巴: ['aruba'], 美國關島: ['guam'], 葛摩聯盟: ['comoros'],
};
async function tw() {
  const xml = await fetchText('https://www.boca.gov.tw/sp-trwa-rss-1.xml');
  if (!xml) throw new Error('BOCA RSS missing');
  const zh = nameIndex('zh-Hant', TW_ALIAS), en = nameIndex('en');
  const prefix = /^(?:法屬|英屬|美屬|荷屬)/;
  const find = (zhName, enName) => {
    for (const n of [zhName, zhName.replace(/共和國$|王國$|聯邦$|邦$/, ''), zhName.replace(prefix, '')]) { const hit = zh(n); if (hit.length) return hit; }
    return enName ? en(enName) : [];
  };
  const whole = new Map(), areas = new Map(), unmatched = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const title = xmlTag(item, 'title');
    const parts = title.split(/\s+-\s+/).map((x) => x.trim());
    const lv = parts[0].match(/第([一二三四])級/);
    const level = lv ? TW_LEVEL[lv[1]] : /未發布/.test(parts[0]) ? 0 : null;
    if (level === null || parts.length < 2) continue;
    const pub = new Date(xmlTag(item, 'pubDate'));
    const date = Number.isNaN(+pub) ? TODAY : new Date(+pub + 8 * 3600e3).toISOString().slice(0, 10); // Taipei date
    const entry = { level, date, url: xmlTag(item, 'link'), title };
    if (parts.length === 3 || parts.length === 2) {
      const t = find(parts[1], parts[2]);
      if (t.length) for (const id of t) whole.set(id, entry);
      else {
        // An area named after its country without a separator: "泰國烏汶府…", "美國-夏威夷州".
        const area = zh.prefix(parts[1]);
        if (area.length) for (const id of area) areas.set(id, [...(areas.get(id) ?? []), entry]); else unmatched.push(parts[1]);
      }
    } else {
      for (const id of find(parts[1], parts[Math.ceil(parts.length / 2)])) areas.set(id, [...(areas.get(id) ?? []), entry]);
    }
  }
  const rows = new Map();
  for (const [id, w] of whole) {
    if (!ids.has(id)) continue;
    const parts = areas.get(id) ?? [];
    const level = Math.max(w.level, ...parts.map((a) => a.level));
    const regional = parts.some((a) => a.level > w.level);
    const date = [w.date, ...parts.map((a) => a.date)].sort().at(-1);
    rows.set(id, [{
      entity_id: id, field_key: 'travel.tw_warning_level', period: date, as_of: date, source_id: 'tw-boca-travel', license_id: 'tw-ogdl-1.0', method: 'reported', retrieved_at: TODAY,
      value: { text: `${TW_TEXT[level]}${regional ? ' (highest level; other areas lower)' : ''}` }, value_num: level, unit: 'level (0-4)',
      note: 'Taiwan Ministry of Foreign Affairs Bureau of Consular Affairs travel warning level, the highest for the country or any listed area: 1 grey reminder, 2 yellow caution, 3 orange avoid travel, 4 red leave as soon as possible; 0 means no level is issued. Processed by Diplomatica from the 國外旅遊警示分級表 feed.',
      release: `外交部領事事務局 國外旅遊警示分級表: ${w.title}`,
      url: w.url || 'https://www.boca.gov.tw/sp-trwa-list-1.html',
      regional,
    }]);
  }
  if (unmatched.length) console.log(`Taiwan BOCA: ${unmatched.length} names not matched: ${unmatched.join(', ')}`);
  return rows;
}

const ISSUERS = [
  ['US State Department', us, 'us-state-travel', 150], ['UK FCDO', uk, 'uk-fcdo-travel', 150],
  ['Canada (Global Affairs)', ca, 'ca-travel-advice', 150], ['Japan MOFA', jp, 'jp-mofa-anzen', 100], ['Netherlands (Nederland Wereldwijd)', nl, 'nl-reisadvies', 150],
  ['New Zealand (SafeTravel)', nz, 'nz-safetravel', 150], ['Ireland (DFA)', ie, 'ie-dfa-travel', 150], ['France (Conseils aux voyageurs)', fr, 'fr-conseils-voyageurs', 150],
  ['Taiwan (BOCA)', tw, 'tw-boca-travel', 120],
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
