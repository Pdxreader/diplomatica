#!/usr/bin/env node
// Refreshes datasets/wikidata-groups/: which alliances and international groups each
// country belongs to (NATO, the EU, BRICS ...), with the date it joined, from
// Wikidata (CC0). The groups themselves are listed by hand in data/groups.json.
//
// Wikidata is community-edited, so a group goes live only when its member count
// matches the count in data/groups.json ("expected"), which a person sets after
// checking the group's own member list. Checked changes that Wikidata lacks go in
// the group's "left" / "joined" lists there. A group that does not match keeps its last
// published members and is listed in review.json with the difference.
//
//   npm run refresh:groups               fetch + gate (needs query.wikidata.org)
//   npm run refresh:groups -- --offline  gate again from candidates.json

import fs from 'node:fs';
import path from 'node:path';
import { getJson, entityByIso3, writeObservations, writeJson, longDate, TODAY, ROOT } from './lib.mjs';

const SOURCE = 'wikidata-groups';
const DIR = `datasets/${SOURCE}`;
const FIELD = 'government.group_memberships';
const groups = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/groups.json'), 'utf8'));

// The group's Wikidata item, from its English Wikipedia article.
const qidQuery = (enwiki) => `SELECT ?org WHERE { <https://en.wikipedia.org/wiki/${encodeURI(enwiki.replace(/ /g, '_'))}> schema:about ?org . }`;

// Members of one group: countries whose "member of" (P463) statement names it, or,
// when no country does, the group's own "has part(s)" (P527) statements. Kept simple
// (no label service, no UNION) so the public endpoint answers in seconds; statements
// with an end date, a deprecated rank, or a role such as observer or partner are
// dropped in membersFrom.
const query = (qid, via) => `
SELECT ?iso3 ?start ?end ?rank ?roleLabel ?dissolved ?via WHERE {
  ${via === 'P463' ? `?country p:P463 ?st . ?st ps:P463 wd:${qid} .` : `wd:${qid} p:P527 ?st . ?st ps:P527 ?country .`}
  ?country wdt:P298 ?iso3 .
  ?st wikibase:rank ?rank .
  OPTIONAL { ?st pq:P580 ?start }
  OPTIONAL { ?st pq:P582 ?end }
  OPTIONAL { ?st pq:P2868 ?role . ?role rdfs:label ?roleLabel . FILTER(LANG(?roleLabel) = "en") }
  OPTIONAL { ?country wdt:P576 ?dissolved }
  BIND("${via}" AS ?via)
}`;

const NOT_FULL = /observer|partner|associate|candidate|guest|applicant|suspend/i;

// One row per country: the earliest start date seen, full members only.
export function membersFrom(bindings) {
  const byVia = { P463: new Map(), P527: new Map() };
  for (const b of bindings) {
    if (b.roleLabel && NOT_FULL.test(b.roleLabel.value)) continue;
    if (b.end || b.dissolved || /DeprecatedRank$/.test(b.rank?.value ?? '')) continue;
    const id = entityByIso3.get(b.iso3.value);
    if (!id) continue;
    const m = byVia[b.via.value];
    const start = b.start?.value?.slice(0, 10) ?? null;
    const prev = m.get(id);
    if (!prev || (start && (!prev.start || start < prev.start))) m.set(id, { id, start });
  }
  const pick = byVia.P463.size ? byVia.P463 : byVia.P527;
  return [...pick.values()].sort((a, b) => a.id.localeCompare(b.id));
}

// Publishes a group when Wikidata's member count matches the checked count in
// data/groups.json. Otherwise the group keeps its last published members (if any)
// and goes on the review list.
export function gateGroups(candidates, published, list = groups) {
  const review = [];
  const final = new Map(); // slug -> members
  for (const g of list) {
    // Checked corrections in data/groups.json, for changes Wikidata has not caught up with:
    // "left": [{ id, date, evidence }] drops a member; "joined": [{ id, since, evidence }] adds one;
    // "dates": [{ id, since, evidence }] replaces a wrong join date.
    let got = candidates[g.slug];
    if (got) {
      const left = new Set((g.left ?? []).map((x) => x.id));
      got = got.filter((m) => !left.has(m.id));
      for (const j of g.joined ?? []) if (!got.some((m) => m.id === j.id)) got.push({ id: j.id, start: j.since ?? null });
      const dates = new Map((g.dates ?? []).map((x) => [x.id, x.since]));
      got = got.map((m) => (dates.has(m.id) ? { ...m, start: dates.get(m.id) } : m));
      got.sort((a, b) => a.id.localeCompare(b.id));
    }
    if (got && got.length === g.expected) { final.set(g.slug, got); continue; }
    const old = published.get(g.slug) ?? [];
    if (old.length) final.set(g.slug, old);
    const ids = new Set((got ?? []).map((m) => m.id));
    const oldIds = new Set(old.map((m) => m.id));
    review.push({
      group: g.slug,
      expected: g.expected,
      found: got ? got.length : null,
      members: got ? got.map((m) => m.id) : null,
      ...(old.length ? { added_since_published: [...ids].filter((x) => !oldIds.has(x)), dropped_since_published: [...oldIds].filter((x) => !ids.has(x)) } : {}),
      action: 'Check the group\'s official member list. If Wikidata is right, update "expected" in data/groups.json; if not, fix Wikidata or leave it.',
    });
  }
  return { final, review };
}

async function main() {
const offline = process.argv.includes('--offline');
let candidates;
if (offline) {
  candidates = JSON.parse(fs.readFileSync(path.join(ROOT, DIR, 'candidates.json'), 'utf8'));
} else {
  candidates = {};
  const sparql = (q) => getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { tries: 2, headers: { accept: 'application/sparql-results+json' } });
  for (const g of groups) {
    try {
      const qid = g.qid ?? (await sparql(qidQuery(g.enwiki))).results.bindings[0]?.org.value.split('/').pop();
      if (!qid) throw new Error(`no Wikidata item for ${g.enwiki}`);
      let bindings = (await sparql(query(qid, 'P463'))).results.bindings;
      if (!bindings.length) bindings = (await sparql(query(qid, 'P527'))).results.bindings;
      candidates[g.slug] = membersFrom(bindings);
      console.log(`${g.slug} (${qid}): ${candidates[g.slug].length} members, expected ${g.expected}`);
    } catch (err) {
      console.error(`${g.slug}: ${err.message.slice(0, 200)}`);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  writeJson(`${DIR}/candidates.json`, candidates);
}

// Last published members, from the current observation files.
const obsDir = path.join(ROOT, DIR, 'observations');
const published = new Map(); // slug -> [{ id, start }]
if (fs.existsSync(obsDir)) {
  for (const f of fs.readdirSync(obsDir).filter((x) => x.endsWith('.json'))) {
    for (const r of JSON.parse(fs.readFileSync(path.join(obsDir, f), 'utf8'))) {
      for (const it of r.value?.items ?? []) {
        if (!published.has(it.slug)) published.set(it.slug, []);
        published.get(it.slug).push({ id: r.entity_id, start: it.since ?? null });
      }
    }
  }
}

const { final, review } = gateGroups(candidates, published);
writeJson(`${DIR}/review.json`, review);

// One observation per country listing its groups.
const rows = new Map();
for (const g of groups) {
  for (const m of final.get(g.slug) ?? []) {
    if (!rows.has(m.id)) rows.set(m.id, []);
    rows.get(m.id).push({ slug: g.slug, label: g.name, text: m.start ? `Member since ${longDate(m.start)}` : 'Member', since: m.start });
  }
}
const out = new Map();
for (const [id, items] of rows) {
  const order = new Map(groups.map((g, i) => [g.slug, i]));
  items.sort((a, b) => order.get(a.slug) - order.get(b.slug));
  out.set(id, [{
    entity_id: id, field_key: FIELD, value: { items }, period: TODAY, as_of: TODAY,
    source_id: SOURCE, license_id: 'cc0-community', method: 'reported', retrieved_at: TODAY,
    note: 'Full members only; observers and partners are not listed. Join dates are from Wikidata and may be the signing or accession date.',
  }]);
}
const res = writeObservations(SOURCE, out, { keyOf: (r) => r.field_key, preserve: ['period', 'as_of', 'retrieved_at'] });
writeJson(`${DIR}/source.json`, {
  id: SOURCE,
  publisher: 'Wikidata (Wikimedia Foundation, community-edited)',
  dataset: 'Memberships of alliances and international groups (property P463, with P527 as a fallback)',
  url: 'https://www.wikidata.org/',
  license_id: 'cc0-community',
  cadence: 'checked monthly by the Refresh data workflow',
  priority: 40,
  last_checked: TODAY,
  short_name: 'Wikidata',
  refresh: 'npm run refresh:groups (a group goes live only when its member count matches data/groups.json; see review.json)',
});
writeJson(`${DIR}/fields.json`, [{
  key: FIELD, aliases: [], category: 'government', label: 'Alliances and groups',
  description: 'Military alliances and international groups the country is a full member of (NATO, the EU, BRICS and others), with the date it joined.',
  unit: null, value_type: 'text', factbook_name: null, tier: 'free', rankable: false, higher_is: 'neutral',
}]);
console.log(`${SOURCE}: ${final.size} of ${groups.length} groups published, ${review.length} to review; ${res.total} rows, ${res.changed} changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
