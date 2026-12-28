#!/usr/bin/env node
// Refreshes datasets/wikidata-leaders/: the current head of state and head of
// government of each country, from Wikidata (CC0). Wikidata is edited by
// volunteers, not a government, so these rows carry the "cc0-community"
// license: shown on the site, kept out of paid bulk files until spot-checked.
//
// Wikidata has stale and vandalised entries, so nothing new goes live unchecked:
//   1. fetch   -> candidates.json (one person per country and role)
//   2. gate    -> published if the Factbook's final edition names the same person,
//                 or if the change is listed in approved.json after a person checked it;
//                 everything else is listed in review.json and the page keeps the Factbook text.
//
//   npm run refresh:leaders                 fetch + gate (needs query.wikidata.org)
//   npm run refresh:leaders -- --offline    gate only, after editing approved.json

import fs from 'node:fs';
import path from 'node:path';
import { getJson, entities, entityByIso3, writeObservations, writeJson, longDate, TODAY, ROOT } from './lib.mjs';

const SOURCE = 'wikidata-leaders';
// Pages with their own official officeholder source.
const SKIP = new Set(['united-states']);

// Two ways to find each role, one query each, limited to our ISO codes so the
// public endpoint answers inside its 60-second limit:
//  - "office": who holds the country's head-of-state office (P1906) or
//    head-of-government office (P1313), read from the person's "position held"
//    (P39) statement. Wikidata editors keep these most current, and the office
//    label ("Prime Minister of France") comes with it.
//  - "direct": the country's own head of state (P35) / head of government (P6)
//    statement, used only when no office holder is found.
// Either way: no end date, not deprecated, and the person is alive.
const query = (kind, role, codes) => {
  const prop = role === 'hos' ? (kind === 'office' ? 'P1906' : 'P35') : (kind === 'office' ? 'P1313' : 'P6');
  const holder = kind === 'office'
    ? `?country wdt:${prop} ?office . ?person p:P39 ?st . ?st ps:P39 ?office .`
    : `?country p:${prop} ?st . ?st ps:${prop} ?person .`;
  return `
SELECT ?iso3 ?country ?person ?personLabel ?start ?office ?officeLabel ?kind ?role WHERE {
  VALUES ?iso3 { ${codes.map((c) => `"${c}"`).join(' ')} }
  ?country wdt:P298 ?iso3 .
  FILTER NOT EXISTS { ?country wdt:P576 ?dissolved }
  ${holder}
  ?st wikibase:rank ?rank .
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER NOT EXISTS { ?st pq:P582 ?end }
  FILTER NOT EXISTS { ?person wdt:P570 ?died }
  OPTIONAL { ?st pq:P580 ?start }
  BIND("${kind}" AS ?kind)
  BIND("${role}" AS ?role)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;
};

const qid = (uri) => uri.split('/').pop();

// Picks one candidate per entity and role from the query results.
export function pickCandidates(bindings) {
  const best = new Map();
  for (const b of bindings) {
    const entityId = entityByIso3.get(b.iso3.value);
    if (!entityId || SKIP.has(entityId)) continue;
    const name = b.personLabel?.value;
    if (!name || /^Q\d+$/.test(name)) continue; // no English label
    const key = `${entityId}|${b.role.value}`;
    const cur = best.get(key);
    const rank = (x) => [x.kind?.value === 'office' ? 1 : 0, x.start?.value ?? ''];
    const [ka, sa] = rank(b);
    const [kb, sb] = cur ? rank(cur) : [-1, ''];
    // An office holder beats a direct statement; then the latest start date wins.
    if (!cur || ka > kb || (ka === kb && sa > sb)) best.set(key, b);
  }
  return [...best.entries()].map(([key, b]) => ({
    entity_id: key.split('|')[0],
    role: b.role.value,
    person: qid(b.person.value),
    name: b.personLabel.value,
    office: b.officeLabel?.value && !/^Q\d+$/.test(b.officeLabel.value) ? b.officeLabel.value : null,
    start: b.start?.value?.slice(0, 10) ?? null,
    country: qid(b.country.value),
    via: b.kind?.value ?? 'direct',
  })).sort((x, y) => x.entity_id.localeCompare(y.entity_id) || x.role.localeCompare(y.role));
}

// Office labels are shown only when they read like a title (labels get vandalised too).
const TITLE = /\b(co-presidents|president|prime minister|premier|chancellor|king|queen|monarch|emperor|emir|sultan|princes?|co-princes?|grand duke|pope|governor|chief minister|chief executive|captains? regent|chairman|chairperson|head of|supreme leader|taoiseach|mayor)\b/i;
// Wikidata can keep a renamed country's old name in office titles ("President of Nauru").
const renamed = (id, text) => { const e = entities.find((x) => x.id === id); return e?.former_name ? text.replace(new RegExp(`\\b${e.former_name}\\b`, 'g'), e.name) : text; };
const officeLabel = (c, role) => renamed(c.entity_id, c.office && TITLE.test(c.office) && !/deputy|vice|member of/i.test(c.office) ? `${c.office.charAt(0).toUpperCase() + c.office.slice(1)} (${role})` : role.charAt(0).toUpperCase() + role.slice(1));

const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// The Factbook's final chief-of-state and head-of-government text (February 2026), by role.
export function factbookLeaders(entityId) {
  const file = path.join(ROOT, 'datasets/cia-factbook/observations', `${entityId}.json`);
  if (!fs.existsSync(file)) return {};
  const row = JSON.parse(fs.readFileSync(file, 'utf8')).find((r) => r.field_key === 'government.executive_branch');
  const text = (re) => norm((row?.value?.items ?? []).filter((i) => re.test(i.label)).map((i) => i.text).join(' '));
  return { hos: text(/chief of state/i), hog: text(/head of government/i) };
}
const namedIn = (name, text) => norm(name).split(/[\s\-.]+/).filter((p) => p.length > 3 && !/^(of|the)$/.test(p)).some((p) => text.includes(p));

// A candidate is published when the Factbook's final edition already names the
// same person (still in office, now with a start date), or when a person checked
// the change and listed it in approved.json. Everything else waits in review.json,
// and that entity keeps showing the Factbook's executive-branch text.
// corrections.json: where Wikidata is wrong or out of date, a person checked the
// current officeholder against an official or news page. A correction applies only
// while Wikidata still shows the person it replaced (`replaces`, or null when
// Wikidata had nobody); once Wikidata changes, the role goes back to review.
export function applyCorrections(candidates, corrections) {
  const out = candidates.map((c) => ({ ...c }));
  for (const k of corrections) {
    const i = out.findIndex((c) => c.entity_id === k.entity_id && c.role === k.role);
    const cur = i >= 0 ? out[i] : null;
    if ((cur?.person ?? null) !== (k.replaces ?? null)) continue;
    const fixed = { entity_id: k.entity_id, role: k.role, person: `checked:${k.name}`, name: k.name, office: k.office, start: k.start ?? null, country: cur?.country ?? k.country, via: 'checked', evidence: k.evidence };
    if (i >= 0) out[i] = fixed; else out.push(fixed);
  }
  return out;
}

// Which roles a published leaders row names, read from its item labels.
export function rolesOf(row) {
  const roles = new Set();
  for (const i of row?.value?.items ?? []) {
    if (/head of state and government/i.test(i.label)) { roles.add('hos'); roles.add('hog'); }
    else if (/head of state/i.test(i.label)) roles.add('hos');
    else if (/head of government/i.test(i.label)) roles.add('hog');
  }
  return roles;
}

// `previous`: the rows published last time, by entity. A leader who was checked and
// published is never dropped by a refresh: if Wikidata stops returning a role (an edit,
// a vandalised statement or a query hiccup, as with Hungary's and Italy's prime
// ministers on 19 December 2026), or a new name waits for review, the entity keeps
// its last published row and the gap is listed in review.json.
export function gate(rawCandidates, approved, factbookText = factbookLeaders, corrections = [], previous = new Map()) {
  const candidates = applyCorrections(rawCandidates, corrections);
  const ok = new Map(approved.map((a) => [`${a.entity_id}|${a.role}|${a.person}`, a]));
  const byEntity = new Map();
  for (const c of candidates) {
    if (!byEntity.has(c.entity_id)) byEntity.set(c.entity_id, []);
    byEntity.get(c.entity_id).push(c);
  }
  for (const entityId of previous.keys()) if (!byEntity.has(entityId) && !SKIP.has(entityId)) byEntity.set(entityId, []);
  const rows = new Map();
  const review = [];
  for (const [entityId, cs] of byEntity) {
    const fb = factbookText(entityId);
    const prev = previous.get(entityId);
    // Compared role by role, so a president who became prime minister still needs a check.
    const status = (c) => (c.via === 'checked' ? 'corrected' : ok.has(`${entityId}|${c.role}|${c.person}`) ? 'approved' : fb[c.role] && namedIn(c.name, fb[c.role]) ? 'matches_factbook' : null);
    const pending = cs.filter((c) => !status(c));
    const missing = [...rolesOf(prev)].filter((role) => !cs.some((c) => c.role === role));
    if (pending.length || missing.length) {
      review.push(...pending.map((c) => ({ ...c, reason: fb[c.role] ? 'differs from the Factbook final edition (Feb 2026)' : 'no Factbook leader to compare' })));
      review.push(...missing.map((role) => ({ entity_id: entityId, role, person: null, name: null, reason: 'Wikidata returned nobody for this role; the last published leaders are kept', published: prev.value.items.map((i) => i.text).join('; ') })));
      if (prev) rows.set(entityId, [prev]);
      continue;
    }
    // An approval may correct the start date (Wikidata sometimes has the nomination date). It
    // also fixes the name: labels get vandalised (on 23 December 2026 the item of Nepal's
    // prime minister was relabelled with the name of Kathmandu's acting mayor for nine hours).
    for (const c of cs) {
      const a = ok.get(`${entityId}|${c.role}|${c.person}`);
      if (a?.start) c.start = a.start;
      if (a?.name) c.name = a.name;
    }
    const hos = cs.find((c) => c.role === 'hos');
    const hog = cs.find((c) => c.role === 'hog');
    const since = (c) => (c.start ? `, since ${longDate(c.start)}` : '');
    // Wikidata sometimes finds the same person only through the country's direct statement,
    // which has no office title: keep the title published last time for that person.
    const label = (c, role) => {
      const fresh = officeLabel(c, role);
      if (c.office) return fresh;
      const old = (prev?.value?.items ?? []).find((i) => i.text.replace(/,\s*since\b.*$/i, '') === c.name && i.label.toLowerCase().endsWith(`(${role})`));
      return old?.label ?? fresh;
    };
    const items = [];
    if (hos && hog && (hos.person === hog.person || hos.name === hog.name)) {
      items.push({ label: label(hos, 'head of state and government'), text: `${hos.name}${since(hos)}` });
    } else {
      if (hos) items.push({ label: label(hos, 'head of state'), text: `${hos.name}${since(hos)}` });
      if (hog) items.push({ label: label(hog, 'head of government'), text: `${hog.name}${since(hog)}` });
    }
    const checked = cs.some((c) => status(c) === 'approved');
    const fix = cs.find((c) => c.via === 'checked');
    // Names we corrected come from the cited page, not Wikidata: label them as cited facts.
    const fixNote = fix ? ` Wikidata was out of date for ${cs.filter((c) => c.via === 'checked').map((c) => c.name).join(' and ')}; that entry was checked against the linked page on ${longDate(TODAY)}.` : '';
    rows.set(entityId, [{
      entity_id: entityId,
      field_key: 'government.leaders',
      value: { items },
      value_num: null,
      unit: null,
      period: TODAY.slice(0, 7),
      as_of: TODAY,
      source_id: SOURCE,
      license_id: fix ? 'facts-cited' : 'cc0-community',
      method: 'reported',
      note: (checked || fix
        ? 'From Wikidata, which volunteers edit. A change since February 2026 was checked against an official or news source before publishing.'
        : 'From Wikidata, which volunteers edit; the same people were in office in the final CIA World Factbook (February 2026).') + fixNote,
      retrieved_at: TODAY,
      release: fix ? `Wikidata, heads of state and government, queried ${longDate(TODAY)}, with corrections checked by Diplomatica` : `Wikidata, heads of state and government, queried ${longDate(TODAY)}`,
      url: fix ? fix.evidence : `https://www.wikidata.org/wiki/${cs[0].country}`,
    }]);
  }
  return { rows, review };
}

const DIR = `datasets/${SOURCE}`;
const readIf = (rel, d) => (fs.existsSync(path.join(ROOT, rel)) ? JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) : d);

async function main() {
  // --offline re-applies the gate to the saved candidates (after editing approved.json).
  if (!process.argv.includes('--offline')) {
    const codes = [...entityByIso3.keys()];
    const bindings = [];
    for (const [kind, role] of [['office', 'hos'], ['office', 'hog'], ['direct', 'hos'], ['direct', 'hog']]) {
      const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query(kind, role, codes))}`;
      const body = await getJson(url, { headers: { accept: 'application/sparql-results+json' } });
      console.log(`${kind} ${role}: ${body.results.bindings.length} statements`);
      bindings.push(...body.results.bindings);
    }
    writeJson(`${DIR}/candidates.json`, pickCandidates(bindings));
  }
  const previous = new Map();
  const obsDir = path.join(ROOT, DIR, 'observations');
  if (fs.existsSync(obsDir)) for (const f of fs.readdirSync(obsDir)) {
    const row = JSON.parse(fs.readFileSync(path.join(obsDir, f), 'utf8')).find((r) => r.field_key === 'government.leaders');
    if (row) previous.set(f.replace(/\.json$/, ''), row);
  }
  const { rows, review } = gate(readIf(`${DIR}/candidates.json`, []), readIf(`${DIR}/approved.json`, []), factbookLeaders, readIf(`${DIR}/corrections.json`, []), previous);
  writeJson(`${DIR}/review.json`, review);
  // Leaders are a snapshot: keep the old row (its dates and note) when nobody changed.
  const res = writeObservations(SOURCE, rows, { keyOf: (r) => r.field_key, preserve: ['period', 'as_of', 'retrieved_at', 'release', 'note'] });
  writeJson(`${DIR}/source.json`, {
    id: SOURCE,
    publisher: 'Wikidata (Wikimedia Foundation, community-edited)',
    dataset: 'Heads of state and government (properties P35, P6, P1906, P1313 and P39)',
    url: 'https://www.wikidata.org/',
    license_id: 'cc0-community',
    cadence: 'checked monthly by the Refresh data workflow',
    priority: 40,
    last_checked: TODAY,
    short_name: 'Wikidata',
    refresh: 'npm run refresh:leaders (then review review.json, add checked changes to approved.json, and run npm run refresh:leaders -- --offline)',
  });
  console.log(`wikidata-leaders: ${res.total} published, ${review.length} waiting in review.json, ${res.changed} new or changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
