#!/usr/bin/env node
// Fetches capital and leader names in each site language from Wikidata (CC0) into
// data/i18n/wikidata-names.json. Country names come from Unicode CLDR at build time
// (src/i18n/names.js), so only these need the network.
//
//   npm run i18n:names        (needs query.wikidata.org; GitHub's runners can reach it)
//
// Capitals: Wikidata's capital (P36) of each country, kept only when its English label
// matches the capital our pages show, so a translated page never names a different
// city from the English one. Leaders: the people in datasets/wikidata-leaders/candidates.json.
import fs from 'node:fs';
import path from 'node:path';
import { getJson, writeJson, entities, ROOT, TODAY } from '../refresh/lib.mjs';
import { LOCALES } from '../../src/i18n/locales.js';
import { EXTRA_PEOPLE } from '../../src/i18n/names.js';

const LANGS = LOCALES.map((l) => l.code);
// Wikidata's language codes, where they differ from ours.
const WD = { zh: 'zh-hans', pt: 'pt-br' };
const wdLang = (l) => WD[l] ?? l;
const ALL_LANGS = ['en', ...LANGS.map(wdLang), 'zh', 'pt'];

const sparql = async (q) => (await getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { headers: { accept: 'application/sparql-results+json' } })).results.bindings;
const labelsQuery = (subject) => `
  ?${subject} rdfs:label ?label . FILTER(LANG(?label) IN (${ALL_LANGS.map((l) => `"${l}"`).join(', ')}))
  BIND(LANG(?label) AS ?lang)`;

// Picks each site language from a list of {lang, label}, with fallbacks (zh-hans, then zh).
function pick(rows) {
  const by = new Map(rows.map((r) => [r.lang, r.label]));
  const out = { en: by.get('en') ?? null };
  for (const l of LANGS) out[l] = by.get(wdLang(l)) ?? by.get(l) ?? null;
  return out;
}
const fold = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

async function capitals() {
  const iso = entities.filter((e) => e.iso3 && e.capital);
  const out = {};
  for (let i = 0; i < iso.length; i += 60) {
    const chunk = iso.slice(i, i + 60);
    const rows = await sparql(`SELECT ?iso3 ?cap ?label ?lang WHERE {
      VALUES ?iso3 { ${chunk.map((e) => `"${e.iso3}"`).join(' ')} }
      ?country wdt:P298 ?iso3 ; wdt:P36 ?cap .
      ${labelsQuery('cap')}
    }`);
    const byCountry = new Map();
    for (const r of rows) {
      const k = r.iso3.value, cap = r.cap.value.split('/').pop();
      if (!byCountry.has(k)) byCountry.set(k, new Map());
      const m = byCountry.get(k);
      if (!m.has(cap)) m.set(cap, []);
      m.get(cap).push({ lang: r.lang.value, label: r.label.value });
    }
    for (const e of chunk) {
      const ours = fold(e.capital.replace(/\s*\(.*\)/, '').split(/[,;]/)[0]);
      for (const [qid, labels] of byCountry.get(e.iso3) ?? []) {
        const names = pick(labels);
        const theirs = fold(names.en);
        if (ours && theirs && (ours === theirs || ours.startsWith(theirs) || theirs.startsWith(ours))) {
          out[e.id] = { qid, ...Object.fromEntries(Object.entries(names).filter(([, v]) => v)) };
          break;
        }
      }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return out;
}

async function people() {
  const file = path.join(ROOT, 'datasets/wikidata-leaders/candidates.json');
  const qids = [...new Set([...JSON.parse(fs.readFileSync(file, 'utf8')).map((c) => c.person).filter(Boolean), ...Object.values(EXTRA_PEOPLE)])];
  const out = {};
  for (let i = 0; i < qids.length; i += 100) {
    const chunk = qids.slice(i, i + 100);
    const rows = await sparql(`SELECT ?p ?label ?lang WHERE {
      VALUES ?p { ${chunk.map((q) => `wd:${q}`).join(' ')} }
      ${labelsQuery('p')}
    }`);
    const by = new Map();
    for (const r of rows) {
      const q = r.p.value.split('/').pop();
      if (!by.has(q)) by.set(q, []);
      by.get(q).push({ lang: r.lang.value, label: r.label.value });
    }
    for (const [q, labels] of by) out[q] = Object.fromEntries(Object.entries(pick(labels)).filter(([, v]) => v));
    await new Promise((r) => setTimeout(r, 1000));
  }
  return out;
}

const data = {
  source: 'Wikidata',
  url: 'https://www.wikidata.org/',
  license_id: 'cc0-1.0',
  retrieved_at: TODAY,
  note: 'Capital and leader names in each site language, from Wikidata labels. Country names come from Unicode CLDR.',
  entities: {},
  capitals: await capitals(),
  people: await people(),
};
writeJson('data/i18n/wikidata-names.json', data);
console.log(`capitals: ${Object.keys(data.capitals).length}, people: ${Object.keys(data.people).length}`);
