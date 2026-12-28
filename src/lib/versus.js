// Country vs country pages (/compare/{a}-vs-{b}/): a curated list of the pairs people
// search for, with their figures side by side. Only these pairs get static pages, in
// every language; any other pair still works in the interactive tool at /compare/
// (?a=...&b=...). The list is short on purpose: each pair is 11 files (9 languages,
// Markdown, JSON) and Cloudflare Pages Free stops at 20,000 files.
//
// Keep slugs stable once published: add pairs, don't rename or reorder their sides.
import { getEntity, getField, getFields, currentValues, observationsOf, history, isSecurityKey } from './data.js';

// [a, b, group]. Order inside a pair follows how people usually search it.
const LIST = [
  // Rivals and powers
  ['united-states', 'china', 'powers'], ['united-states', 'russia', 'powers'], ['china', 'russia', 'powers'], ['china', 'india', 'powers'],
  ['united-states', 'india', 'powers'], ['united-states', 'japan', 'powers'], ['united-states', 'germany', 'powers'], ['united-states', 'united-kingdom', 'powers'],
  ['united-states', 'france', 'powers'], ['united-states', 'brazil', 'powers'], ['united-states', 'australia', 'powers'], ['china', 'japan', 'powers'],
  ['china', 'united-kingdom', 'powers'], ['china', 'germany', 'powers'], ['russia', 'india', 'powers'], ['india', 'japan', 'powers'],
  // North America
  ['united-states', 'canada', 'americas'], ['united-states', 'mexico', 'americas'], ['canada', 'mexico', 'americas'], ['canada', 'australia', 'americas'],
  ['canada', 'united-kingdom', 'americas'], ['canada', 'russia', 'americas'],
  // Latin America
  ['brazil', 'argentina', 'americas'], ['brazil', 'mexico', 'americas'], ['argentina', 'chile', 'americas'], ['chile', 'peru', 'americas'],
  ['colombia', 'venezuela', 'americas'], ['colombia', 'mexico', 'americas'], ['peru', 'bolivia', 'americas'], ['uruguay', 'paraguay', 'americas'],
  ['cuba', 'dominican-republic', 'americas'], ['costa-rica', 'panama', 'americas'], ['mexico', 'spain', 'americas'], ['brazil', 'portugal', 'americas'],
  // Europe
  ['united-kingdom', 'france', 'europe'], ['united-kingdom', 'germany', 'europe'], ['united-kingdom', 'ireland', 'europe'], ['united-kingdom', 'italy', 'europe'],
  ['france', 'germany', 'europe'], ['france', 'spain', 'europe'], ['france', 'italy', 'europe'], ['germany', 'italy', 'europe'],
  ['germany', 'austria', 'europe'], ['germany', 'switzerland', 'europe'], ['germany', 'poland', 'europe'], ['germany', 'netherlands', 'europe'],
  ['spain', 'portugal', 'europe'], ['spain', 'italy', 'europe'], ['italy', 'greece', 'europe'], ['netherlands', 'belgium', 'europe'],
  ['switzerland', 'austria', 'europe'], ['sweden', 'norway', 'europe'], ['sweden', 'finland', 'europe'], ['norway', 'denmark', 'europe'],
  ['denmark', 'sweden', 'europe'], ['poland', 'czechia', 'europe'], ['hungary', 'romania', 'europe'], ['serbia', 'croatia', 'europe'],
  ['greece', 'turkey', 'europe'], ['ukraine', 'poland', 'europe'], ['russia', 'ukraine', 'europe'], ['estonia', 'latvia', 'europe'],
  // Middle East and North Africa
  ['israel', 'iran', 'mideast'], ['iran', 'iraq', 'mideast'], ['iran', 'saudi-arabia', 'mideast'], ['saudi-arabia', 'united-arab-emirates', 'mideast'],
  ['qatar', 'united-arab-emirates', 'mideast'], ['turkey', 'iran', 'mideast'], ['israel', 'egypt', 'mideast'], ['egypt', 'saudi-arabia', 'mideast'],
  ['morocco', 'algeria', 'mideast'], ['egypt', 'ethiopia', 'mideast'], ['jordan', 'lebanon', 'mideast'], ['kuwait', 'qatar', 'mideast'],
  // Sub-Saharan Africa
  ['nigeria', 'south-africa', 'africa'], ['nigeria', 'ghana', 'africa'], ['kenya', 'tanzania', 'africa'], ['kenya', 'uganda', 'africa'],
  ['kenya', 'nigeria', 'africa'], ['ethiopia', 'eritrea', 'africa'], ['south-africa', 'egypt', 'africa'], ['rwanda', 'burundi', 'africa'],
  ['zimbabwe', 'zambia', 'africa'], ['senegal', 'cote-divoire', 'africa'],
  // Asia and the Pacific
  ['japan', 'south-korea', 'asia'], ['north-korea', 'south-korea', 'asia'], ['china', 'taiwan', 'asia'], ['china', 'south-korea', 'asia'],
  ['india', 'pakistan', 'asia'], ['india', 'bangladesh', 'asia'], ['pakistan', 'bangladesh', 'asia'], ['pakistan', 'afghanistan', 'asia'],
  ['india', 'sri-lanka', 'asia'], ['india', 'nepal', 'asia'], ['india', 'indonesia', 'asia'], ['singapore', 'malaysia', 'asia'],
  ['singapore', 'hong-kong', 'asia'], ['thailand', 'vietnam', 'asia'], ['thailand', 'malaysia', 'asia'], ['indonesia', 'malaysia', 'asia'],
  ['philippines', 'indonesia', 'asia'], ['vietnam', 'philippines', 'asia'], ['china', 'vietnam', 'asia'], ['japan', 'taiwan', 'asia'],
  ['australia', 'new-zealand', 'asia'], ['japan', 'nigeria', 'asia'], ['australia', 'indonesia', 'asia'], ['armenia', 'azerbaijan', 'asia'], ['kazakhstan', 'uzbekistan', 'asia'],
];

export const VERSUS_GROUPS = ['powers', 'americas', 'europe', 'mideast', 'africa', 'asia'];

export const pairSlug = (a, b) => `${a}-vs-${b}`;

export const getPairs = (() => {
  let cache;
  return () => cache ??= LIST.map(([a, b, group]) => ({ slug: pairSlug(a, b), a: getEntity(a), b: getEntity(b), group })).filter((p) => p.a && p.b);
})();

const bySlug = () => new Map(getPairs().map((p) => [p.slug, p]));
export const getPair = (slug) => bySlug().get(slug) ?? null;

// The curated page for two places, in either order, or null.
export const findPair = (a, b) => getPair(pairSlug(a, b)) ?? getPair(pairSlug(b, a));

// Where to send a reader who wants to compare two places: the static page when the
// pair is curated, otherwise the interactive tool.
export const comparePath = (a, b) => {
  const p = findPair(a, b);
  return p ? `/compare/${p.slug}/` : `/compare/?a=${a}&b=${b}`;
};

// Curated pairs that include a place.
export const pairsWith = (id) => getPairs().filter((p) => p.a.id === id || p.b.id === id);

// The fields compared, in page order: capital, then public non-security rankable fields.
export const compareKeys = () => ['government.capital', ...getFields().filter((f) => f.rankable && f.tier !== 'premium' && !isSecurityKey(f.key)).map((f) => f.key)];

// Headline questions, in order. `more` says whether a bigger number answers the question.
export const HEADLINES = [
  { id: 'population', keys: ['people.population'] },
  { id: 'area', keys: ['geography.area'] },
  { id: 'economy', keys: ['economy.gdp_nominal', 'economy.gdp_ppp'] },
  { id: 'income', keys: ['economy.gdp_per_capita_nominal', 'economy.gdp_per_capita_ppp'] },
  { id: 'life', keys: ['people.life_expectancy'] },
];

const yearOf = (obs) => String(obs?.period ?? '').match(/^\d{4}/)?.[0] ?? '';

// Rows for the table: every compared field where at least one side has a value, with
// flags when both sides have one but for different years or from different sources.
export function pairRows(pair) {
  const va = currentValues(pair.a.id), vb = currentValues(pair.b.id);
  return compareKeys().map((key) => {
    const x = va.get(key) ?? null, y = vb.get(key) ?? null;
    if (!x && !y) return null;
    if (key !== 'government.capital' && x?.value_num == null && y?.value_num == null) return null;
    const both = Boolean(x && y);
    return {
      key, field: getField(key), a: x, b: y, both,
      diffYears: both && yearOf(x) && yearOf(y) && yearOf(x) !== yearOf(y),
      diffSources: both && x.source_id !== y.source_id,
    };
  }).filter(Boolean);
}

// Headline comparisons (population, area, economy, income, life expectancy): the first
// key both places have, the leader, and how many times larger.
export function pairHeadlines(pair) {
  const va = currentValues(pair.a.id), vb = currentValues(pair.b.id);
  return HEADLINES.map((h) => {
    const key = h.keys.find((k) => va.get(k)?.value_num != null && vb.get(k)?.value_num != null);
    if (!key) return null;
    const a = va.get(key), b = vb.get(key);
    const lead = a.value_num >= b.value_num ? 'a' : 'b';
    const hi = Math.max(a.value_num, b.value_num), lo = Math.min(a.value_num, b.value_num);
    return { id: h.id, key, a, b, lead, ratio: lo > 0 ? hi / lo : null, tie: a.value_num === b.value_num, diffYears: yearOf(a) !== yearOf(b), ppp: key.endsWith('_ppp') };
  }).filter(Boolean);
}

// When the page's own layout or text last changed (the figures carry their own dates).
export const VERSUS_MODIFIED = '2026-12-28';

// GDP by year and source: only rows where both places have a figure for the same year
// from the same publisher, so every row is a fair comparison. Nominal GDP lists every
// year and publisher we hold; growth lists each year, and the other measures the newest
// shared year, from the source behind the current value.
const GDP_ROWS = [
  { key: 'economy.gdp_nominal', all: true },
  { key: 'economy.gdp_ppp' },
  { key: 'economy.gdp_per_capita_nominal' },
  { key: 'economy.gdp_per_capita_ppp' },
  { key: 'economy.gdp_growth_real', years: true },
];
export function pairGdp(pair) {
  return GDP_ROWS.flatMap(({ key, all, years }) => {
    const obs = (e) => (all ? observationsOf(e.id, key) : history(e.id, key)).filter((o) => o.value_num != null && o.period && o.method !== 'forecast');
    const theirs = obs(pair.b);
    const rows = obs(pair.a)
      .map((a) => ({ key, period: String(a.period), a, b: theirs.find((o) => String(o.period) === String(a.period) && o.source_id === a.source_id) }))
      .filter((r) => r.b)
      .sort((x, y) => y.period.localeCompare(x.period) || Number(x.a.source_id === 'cia-factbook-final') - Number(y.a.source_id === 'cia-factbook-final'));
    return all || years ? rows : rows.slice(0, 1);
  });
}

// A pair page is indexed when the two places share at least this many figures.
export const MIN_SHARED_ROWS = 10;
export const pairIndexable = (pair) => pairRows(pair).filter((r) => r.both).length >= MIN_SHARED_ROWS;
