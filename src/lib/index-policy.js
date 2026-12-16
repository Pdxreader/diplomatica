// Which templated pages are substantial enough to ask search engines to index.
//
// A page that is built from a template but carries almost no data of its own
// (a field with one leftover entry, a country with no listed airports, a
// security page with a single note) looks like a doorway page to search and
// AI-search spam filters. Those pages stay online and linked, so people and
// agents can still open them, but they are marked noindex and left out of the
// sitemaps. The page template and src/lib/sitemaps.js both read this file, so
// the two always agree; check:seo errors if a sitemap lists a noindex page.
import { publicFields, getEntities, currentValue, currentValues, isSecurityKey } from './data.js';
import { riskSnapshot } from './risk.js';
import { placeAirports } from './airports.js';

// A field page needs at least this many countries with a value.
export const MIN_FIELD_ENTRIES = 10;
// A country security page needs at least this many facts (fields plus risk indicators).
export const MIN_SECURITY_FACTS = 3;

let fieldPolicy;
function fields() {
  if (fieldPolicy) return fieldPolicy;
  const entities = getEntities();
  const list = publicFields().map((f) => ({ f, n: entities.reduce((s, e) => s + (currentValue(e.id, f.key) ? 1 : 0), 0) }));
  // Some legacy Factbook fields appear under two keys with the same label (for
  // example geography.climate and environment.climate). Keys never change, so
  // both pages stay; only the fuller one is indexed, and the other links to it.
  const byLabel = new Map();
  for (const x of list) {
    const k = x.f.label.toLowerCase();
    const cur = byLabel.get(k);
    if (!cur || x.n > cur.n || (x.n === cur.n && (x.f.order ?? 0) < (cur.f.order ?? 0))) byLabel.set(k, x);
  }
  fieldPolicy = new Map(list.map((x) => {
    const primary = byLabel.get(x.f.label.toLowerCase());
    const duplicateOf = primary.f.key !== x.f.key ? primary.f.key : null;
    // Crop and food trade fields (agriculture.*) are ranked on /food/{crop}/, which is the indexed page.
    return [x.f.key, { entries: x.n, duplicateOf, index: x.n >= MIN_FIELD_ENTRIES && !duplicateOf && x.f.category !== 'agriculture' }];
  }));
  return fieldPolicy;
}

// { entries, duplicateOf, index } for /field/{key}/.
export const fieldPage = (key) => fields().get(key) ?? { entries: 0, duplicateOf: null, index: false };

// Facts shown on /country/{id}/security/.
export function securityFactCount(id) {
  const keys = [...currentValues(id).keys()].filter(isSecurityKey).length;
  return keys + (riskSnapshot(id)?.dims.length ?? 0);
}
export const securityIndexable = (id) => securityFactCount(id) >= MIN_SECURITY_FACTS;

// /airports/{id}/ (every language) is indexed only when it lists at least one airport.
export const airportsIndexable = (id) => (placeAirports(id)?.airports.length ?? 0) > 0;

// /compare/{a}-vs-{b}/ (every language) is indexed only when the two places share at
// least MIN_SHARED_ROWS figures (src/lib/versus.js); all curated pairs do today.
export { pairIndexable as versusIndexable } from './versus.js';
