#!/usr/bin/env node
// Refreshes datasets/wikidata-leaders/: the current head of state and head of
// government of each country, from Wikidata (CC0). Wikidata is edited by
// volunteers, not a government, so these rows carry the "cc0-community"
// license: shown on the site, kept out of paid bulk files until spot-checked.
//
// A statement counts as current when it has no end date and is not deprecated.
// If several are current (stale edits), the one with the latest start date wins.
//
//   npm run refresh:leaders

import { getJson, entityByIso3, writeObservations, writeJson, longDate, TODAY } from './lib.mjs';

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

export function leaderRows(bindings) {
  // entity -> role -> best binding
  const best = new Map();
  for (const b of bindings) {
    const entityId = entityByIso3.get(b.iso3.value);
    if (!entityId || SKIP.has(entityId)) continue;
    const name = b.personLabel?.value;
    if (!name || /^Q\d+$/.test(name)) continue; // no English label
    const role = b.role.value;
    if (!best.has(entityId)) best.set(entityId, {});
    const slot = best.get(entityId);
    const cur = slot[role];
    const rank = (x) => [x.kind?.value === 'office' ? 1 : 0, x.start?.value ?? ''];
    const [ka, sa] = rank(b);
    const [kb, sb] = cur ? rank(cur) : [-1, ''];
    // An office holder beats a direct statement; then the latest start date wins.
    if (!cur || ka > kb || (ka === kb && sa > sb)) slot[role] = b;
  }

  const rows = new Map();
  for (const [entityId, slot] of best) {
    const items = [];
    const since = (b) => (b.start ? `, since ${longDate(b.start.value)}` : '');
    const office = (b, fallback) => b.officeLabel?.value && !/^Q\d+$/.test(b.officeLabel.value) ? b.officeLabel.value.charAt(0).toUpperCase() + b.officeLabel.value.slice(1) : fallback;
    const { hos, hog } = slot;
    if (hos && hog && hos.person.value === hog.person.value) {
      items.push({ label: `${office(hos, 'Head of state')} (head of state and government)`, text: `${hos.personLabel.value}${since(hos)}` });
    } else {
      if (hos) items.push({ label: `${office(hos, 'Head of state')} (head of state)`, text: `${hos.personLabel.value}${since(hos)}` });
      if (hog) items.push({ label: `${office(hog, 'Head of government')} (head of government)`, text: `${hog.personLabel.value}${since(hog)}` });
    }
    if (!items.length) continue;
    const country = qid((hos ?? hog).country.value);
    rows.set(entityId, [{
      entity_id: entityId,
      field_key: 'government.leaders',
      value: { items },
      value_num: null,
      unit: null,
      period: TODAY.slice(0, 7),
      as_of: TODAY,
      source_id: SOURCE,
      license_id: 'cc0-community',
      method: 'reported',
      note: 'From Wikidata, which volunteers edit. Check an official government site before relying on it.',
      retrieved_at: TODAY,
      release: `Wikidata, heads of state and government, queried ${longDate(TODAY)}`,
      url: `https://www.wikidata.org/wiki/${country}`,
    }]);
  }
  return rows;
}

async function main() {
  const codes = [...entityByIso3.keys()];
  const bindings = [];
  for (const [kind, role] of [['office', 'hos'], ['office', 'hog'], ['direct', 'hos'], ['direct', 'hog']]) {
    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query(kind, role, codes))}`;
    const body = await getJson(url, { headers: { accept: 'application/sparql-results+json' } });
    console.log(`${kind} ${role}: ${body.results.bindings.length} statements`);
    bindings.push(...body.results.bindings);
  }
  const rows = leaderRows(bindings);
  // Leaders are a snapshot: keep the old row (and its date) when nobody changed.
  const res = writeObservations(SOURCE, rows, { keyOf: (r) => r.field_key });
  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE,
    publisher: 'Wikidata (Wikimedia Foundation, community-edited)',
    dataset: 'Heads of state and government (properties P35 and P6)',
    url: 'https://www.wikidata.org/',
    license_id: 'cc0-community',
    cadence: 'checked monthly by the Refresh data workflow',
    priority: 40,
    last_checked: TODAY,
    short_name: 'Wikidata',
    refresh: 'npm run refresh:leaders',
  });
  console.log(`wikidata-leaders: ${res.total} rows for ${res.entities} entities, ${res.changed} new or changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
