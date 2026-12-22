#!/usr/bin/env node
// Counts entries on two official sanctions lists by the country of their addresses:
//   - datasets/ofac-sdn: the US Treasury OFAC Specially Designated Nationals (SDN) list
//     (public domain, US government work), from ADD.CSV (addresses) and SDN.CSV;
//   - datasets/uk-sanctions-list: the UK Sanctions List (FCDO), CSV edition
//     (Open Government Licence v3.0).
// An entry is counted once per country even if it has several addresses there. An
// address in a country does not mean the entry is from that country or targets it
// (OFAC makes the same point), so the field names and notes say "with an address in".
// Only counts are stored: no names of listed people.
//
//   npm run refresh:sanctions
import fs from 'node:fs';
import path from 'node:path';
import { writeObservations, entities, TODAY, ROOT } from './lib.mjs';
import { parseCsv } from './ourairports.mjs';

const UA = { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' };
const OFAC_ADD = 'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/ADD.CSV';
const OFAC_SDN = 'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV';
const UK_CSV = 'https://sanctionslist.fcdo.gov.uk/docs/UK-Sanctions-List.csv';

// Country names as the lists write them -> entity ids.
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
const ALIASES = {
  'korea north': 'north-korea', 'north korea': 'north-korea', 'democratic people s republic of korea': 'north-korea', 'dprk': 'north-korea', 'korea dprk': 'north-korea',
  'korea south': 'south-korea', 'south korea': 'south-korea', 'republic of korea': 'south-korea', 'korea republic of': 'south-korea',
  'burma': 'burma', 'myanmar': 'burma', 'russia': 'russia', 'russian federation': 'russia',
  'congo democratic republic of the': 'democratic-republic-of-the-congo', 'democratic republic of the congo': 'democratic-republic-of-the-congo', 'congo kinshasa': 'democratic-republic-of-the-congo', 'drc': 'democratic-republic-of-the-congo',
  'congo republic of the': 'republic-of-the-congo', 'republic of the congo': 'republic-of-the-congo', 'congo': 'republic-of-the-congo', 'congo brazzaville': 'republic-of-the-congo',
  'cote d ivoire': 'cote-divoire', 'ivory coast': 'cote-divoire', 'turkey': 'turkey', 'turkiye': 'turkey', 'czech republic': 'czechia', 'czechia': 'czechia',
  'bahamas the': 'the-bahamas', 'the bahamas': 'the-bahamas', 'bahamas': 'the-bahamas', 'gambia the': 'the-gambia', 'the gambia': 'the-gambia', 'gambia': 'the-gambia',
  'macau': 'macau', 'macao': 'macau', 'hong kong': 'hong-kong', 'china': 'china', 'people s republic of china': 'china', 'taiwan': 'taiwan',
  'west bank': 'west-bank', 'gaza': 'gaza-strip', 'gaza strip': 'gaza-strip', 'region gaza': 'gaza-strip', 'region west bank': 'west-bank',
  'syria': 'syria', 'syrian arab republic': 'syria', 'iran': 'iran', 'iran islamic republic of': 'iran', 'vietnam': 'vietnam', 'viet nam': 'vietnam', 'laos': 'laos', 'lao pdr': 'laos',
  'micronesia federated states of': 'micronesia', 'swaziland': 'eswatini', 'eswatini': 'eswatini', 'macedonia': 'north-macedonia', 'north macedonia': 'north-macedonia',
  'cape verde': 'cabo-verde', 'cabo verde': 'cabo-verde', 'east timor': 'timor-leste', 'timor leste': 'timor-leste', 'united states': 'united-states', 'united states of america': 'united-states', 'usa': 'united-states',
  'united kingdom': 'united-kingdom', 'uk': 'united-kingdom', 'great britain': 'united-kingdom', 'uae': 'united-arab-emirates', 'brunei darussalam': 'brunei', 'moldova republic of': 'moldova',
  'tanzania united republic of': 'tanzania', 'venezuela bolivarian republic of': 'venezuela', 'bolivia plurinational state of': 'bolivia', 'curacao': 'curacao', 'sint maarten': 'sint-maarten',
  'saint kitts and nevis': 'saint-kitts-and-nevis', 'st kitts and nevis': 'saint-kitts-and-nevis', 'saint vincent and the grenadines': 'saint-vincent-and-the-grenadines', 'st vincent and the grenadines': 'saint-vincent-and-the-grenadines',
  'saint lucia': 'saint-lucia', 'st lucia': 'saint-lucia', 'virgin islands british': 'british-virgin-islands', 'british virgin islands': 'british-virgin-islands', 'kosovo': 'kosovo', 'palestinian territories': null, 'palestine': null,
  'congo democratic republic': 'democratic-republic-of-the-congo', 'congo republic': 'republic-of-the-congo', 'north macedonia the republic of': 'north-macedonia',
  'man isle of': 'isle-of-man', 'isle of man': 'isle-of-man', 'northern gaza': 'gaza-strip', 'north gaza': 'gaza-strip', 'northern mali': 'mali',
  // Areas shared, disputed or wider than one place: not counted for any.
  'occupied palestinian territories': null, 'palestinian': null, 'kafia kingi': null, 'kashmir': null, 'jammu and kashmir': null, 'commonwealth of independent states': null,
  'crimea': 'ukraine', 'region crimea': 'ukraine', 'kyrgyz republic': 'kyrgyzstan', 'slovak republic': 'slovakia', 'holy see': 'holy-see', 'vatican city': 'holy-see',
};
const BY_NAME = new Map();
for (const e of entities) for (const n of [e.name, e.former_name, e.name_official, e.name_local].filter(Boolean)) if (!BY_NAME.has(norm(n))) BY_NAME.set(norm(n), e.id);
export function countryId(name) {
  // OFAC writes some areas as "Region: Crimea"; match the area name.
  const k = norm(name).replace(/^region /, '');
  if (!k || k === '0') return undefined;
  if (k in ALIASES) return ALIASES[k];
  return BY_NAME.get(k) ?? BY_NAME.get(k.replace(/^the /, '')) ?? undefined;
}

async function text(url) {
  let last;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      return await res.text();
    } catch (err) { last = err; await new Promise((r) => setTimeout(r, 3000 * 2 ** i)); }
  }
  throw last;
}
const headless = (csv, cols) => parseCsv(`${cols.join(',')}\n${csv}`);
const unknown = new Map();
const note = (name) => unknown.set(name, (unknown.get(name) ?? 0) + 1);

// ---- OFAC SDN: ADD.CSV has no header: ent_num, add_num, address, city/state/postal, country, remarks. "-0-" means empty. ----
async function ofac() {
  const sdn = headless(await text(OFAC_SDN), ['ent_num', 'name', 'type', 'program', 'title', 'call_sign', 'vess_type', 'tonnage', 'grt', 'vess_flag', 'vess_owner', 'remarks']);
  const live = new Set(sdn.map((r) => r.ent_num.trim()));
  const add = headless(await text(OFAC_ADD), ['ent_num', 'add_num', 'address', 'city', 'country', 'remarks']);
  const by = new Map();
  for (const r of add) {
    const ent = r.ent_num.trim();
    if (!live.has(ent)) continue;
    const c = r.country.trim();
    if (!c || c === '-0-') continue;
    const id = countryId(c);
    if (id === undefined) { note(`OFAC: ${c}`); continue; }
    if (!id) continue;
    if (!by.has(id)) by.set(id, new Set());
    by.get(id).add(ent);
  }
  return { by, total: live.size };
}

// ---- UK Sanctions List CSV: a title row or two, then a header row with "Unique ID". ----
async function uk() {
  const raw = await text(UK_CSV);
  const lines = raw.replace(/^﻿/, '').split(/\r?\n/);
  const start = lines.findIndex((l) => /unique id/i.test(l));
  if (start < 0) throw new Error('UK Sanctions List: no header row with "Unique ID"');
  const rows = parseCsv(lines.slice(start).join('\n'));
  const head = Object.keys(rows[0] ?? {});
  const idCol = head.find((h) => /^unique id$/i.test(h.trim()));
  const countryCols = head.filter((h) => /address country/i.test(h));
  if (!idCol || !countryCols.length) throw new Error(`UK Sanctions List: columns not found (${head.join(' | ')})`);
  const by = new Map();
  const all = new Set();
  for (const r of rows) {
    const uid = r[idCol]?.trim();
    if (!uid) continue;
    all.add(uid);
    for (const col of countryCols) {
      const c = r[col]?.trim();
      if (!c) continue;
      const id = countryId(c);
      if (id === undefined) { note(`UK: ${c}`); continue; }
      if (!id) continue;
      if (!by.has(id)) by.set(id, new Set());
      by.get(id).add(uid);
    }
  }
  return { by, total: all.size };
}

// The datasets' source.json and fields.json live in scripts/refresh/sanctions-meta/ and are
// copied in on the first successful run, so a dataset never exists without observations.
function ensureMeta(id) {
  for (const f of ['source.json', 'fields.json']) {
    const to = path.join(ROOT, 'datasets', id, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'scripts/refresh/sanctions-meta', id, f), to);
  }
}

function rows(by, { source, license, key, url, noteText }) {
  const out = new Map();
  for (const [id, set] of by) out.set(id, [{
    entity_id: id, field_key: key, value: set.size, value_num: set.size, unit: 'entries', period: TODAY, as_of: TODAY,
    source_id: source, license_id: license, method: 'computed', retrieved_at: TODAY, url, note: noteText,
  }]);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = await Promise.allSettled([ofac(), uk()]);
  let failed = 0;
  if (results[0].status === 'fulfilled') {
    const { by, total } = results[0].value;
    ensureMeta('ofac-sdn');
    const r = writeObservations('ofac-sdn', rows(by, { source: 'ofac-sdn', license: 'public-domain-us-gov', key: 'sanctions.us_sdn_entries', url: 'https://sanctionslist.ofac.treas.gov/Home/static/sdn.html',
      noteText: 'Entries on the OFAC Specially Designated Nationals list with at least one address in this place, counted by Diplomatica from the list\'s address file. An address here does not mean the person, company, vessel or group is from this place or that the sanctions target it.' }), { keyOf: (x) => x.field_key, preserve: ['retrieved_at', 'period', 'as_of'] });
    console.log(`OFAC SDN: ${total} entries; ${r.entities} places (${r.changed} changed).`);
  } else { failed++; console.error('OFAC SDN failed:', results[0].reason?.message); }
  if (results[1].status === 'fulfilled') {
    const { by, total } = results[1].value;
    ensureMeta('uk-sanctions-list');
    const r = writeObservations('uk-sanctions-list', rows(by, { source: 'uk-sanctions-list', license: 'ogl-uk-3.0', key: 'sanctions.uk_list_entries', url: 'https://www.gov.uk/government/publications/the-uk-sanctions-list',
      noteText: 'Designations on the UK Sanctions List with at least one address in this place, counted by Diplomatica from the list\'s CSV edition. An address here does not mean the person, company, ship or group is from this place or that the sanctions target it.' }), { keyOf: (x) => x.field_key, preserve: ['retrieved_at', 'period', 'as_of'] });
    console.log(`UK Sanctions List: ${total} designations; ${r.entities} places (${r.changed} changed).`);
  } else { failed++; console.error('UK Sanctions List failed:', results[1].reason?.message); }
  if (unknown.size) console.log('Country names not matched (add to ALIASES):', [...unknown].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`).join('; '));
  if (failed === 2) process.exit(1);
}
