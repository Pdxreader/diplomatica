// Links between related pages: neighbours, nearby countries, comparisons and the
// rankings a country appears in. Built from the same data the pages show, so every
// link points at a page that exists.
import { getEntities, getEntity, getField, publicFields, rankOf, ranking, currentValues, formatNum, nameIn } from './data.js';
import { borderCountries } from './answers.js';

const LISTED = new Set(['sovereign', 'dependency', 'disputed']);

// Great-circle distance in km between two [lat, lon] centroids.
function km([a1, o1], [a2, o2]) {
  const r = Math.PI / 180;
  const h = Math.sin(((a2 - a1) * r) / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(((o2 - o1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Land neighbours first, then the closest places by centroid, up to `n`.
export function nearby(e, n = 8) {
  const all = getEntities();
  const borders = borderCountries(e, all).filter((x) => LISTED.has(x.kind));
  if (!e.centroid) return { borders, near: [] };
  const near = all
    .filter((x) => x.id !== e.id && x.centroid && LISTED.has(x.kind) && !borders.includes(x))
    .map((x) => ({ x, d: km(e.centroid, x.centroid) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, Math.max(0, n - borders.length))
    .map((r) => r.x);
  return { borders, near };
}

// Other places in the same region, by population (largest first).
export function sameRegion(e, n = 12) {
  const pop = (x) => currentValues(x.id).get('people.population')?.value_num ?? 0;
  return getEntities()
    .filter((x) => x.id !== e.id && x.region_id === e.region_id && LISTED.has(x.kind))
    .sort((a, b) => pop(b) - pop(a))
    .slice(0, n);
}

// The parent country of a dependency, if it has its own page.
export const parentOf = (e) => (e.parent_id ? getEntity(e.parent_id) ?? null : null);

// Every public ranking the country appears in, in field catalog order.
export function rankingsFor(e) {
  if (e.kind !== 'sovereign') return [];
  const values = currentValues(e.id);
  return publicFields()
    .filter((f) => f.rankable)
    .map((f) => ({ f, r: rankOf(e.id, f.key), obs: values.get(f.key) }))
    .filter((x) => x.r && x.obs)
    .map((x) => ({ ...x, text: formatNum(x.obs, x.f) }));
}

const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

// One sentence naming the rankings where the country places highest.
export function rankingSummary(e, rows) {
  if (!rows.length) return '';
  const top = [...rows].sort((a, b) => a.r.rank - b.r.rank).slice(0, 3);
  const parts = top.map((x) => `${x.f.label} (${ordinal(x.r.rank)} of ${x.r.of})`);
  const list = parts.length < 2 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
  return `${nameIn(e).replace(/^./, (c) => c.toUpperCase())} appears in ${rows.length} country rankings. Its top placings, counting 1st as the highest value, are ${list}.`;
}

export { ranking, getField };
