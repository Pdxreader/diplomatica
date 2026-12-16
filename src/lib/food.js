// Crops and food trade, from datasets/usda-psd (USDA Foreign Agricultural Service,
// Production, Supply and Distribution database, CC BY 4.0): how much of each major crop
// and meat every place produces, uses at home, imports and exports, by marketing year.
// Read by the country pages ("Crops and food trade" section), /food/ and /food/{crop}/
// in every language, /food/{crop}.md, /v1/food*.json and the MCP get_food_trade tool.
//
// USDA reports the European Union as one place for most commodities, so the EU appears
// in the rankings (marked) and its member states point to it.
import { COMMODITIES, MEASURES, fieldKey } from '../../scripts/refresh/usda-psd-commodities.mjs';
import { getEntities, getEntity, currentValue, groupMembers, getSources } from './data.js';

export { COMMODITIES, MEASURES, fieldKey };
export const FOOD_SOURCE = 'usda-psd';
export const FOOD_PAGE = 'https://apps.fas.usda.gov/psdonline/app/index.html#/app/advQuery';
export const FOOD_LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const MEASURE_IDS = MEASURES.map((m) => m.id);

export const cropSlug = (id) => id.replace(/_/g, '-');
export const cropBySlug = (slug) => COMMODITIES.find((c) => cropSlug(c.id) === slug) ?? null;
export const foodPath = (cid) => (cid ? `/food/${cropSlug(cid)}/` : '/food/');
export const foodSource = () => getSources().get(FOOD_SOURCE);

// The marketing year shown everywhere (USDA's latest estimate year), e.g. "2025/26".
export const foodYear = () => currentValue('world', 'agriculture.food_trade_year')?.value ?? null;
export const foodAsOf = () => currentValue('world', 'agriculture.food_trade_year')?.retrieved_at ?? foodSource()?.last_checked ?? null;

// Places that can appear in a ranking: everything but the world total.
const rankable = () => getEntities().filter((e) => e.kind !== 'world' && e.kind !== 'ocean');

const tableCache = new Map();
// Every place with a value for one commodity and measure in the latest marketing year,
// largest first, with its share of the world total.
export function cropTable(cid, measure) {
  const key = fieldKey(cid, measure);
  if (tableCache.has(key)) return tableCache.get(key);
  const year = foodYear();
  const world = currentValue('world', key);
  const worldVal = world && world.period === year ? world.value_num : null;
  const rows = rankable()
    .map((e) => ({ entity: e, obs: currentValue(e.id, key) }))
    .filter((r) => r.obs?.value_num > 0 && r.obs.period === year)
    .sort((a, b) => b.obs.value_num - a.obs.value_num)
    .map((r, i) => ({ ...r, value: r.obs.value_num, rank: i + 1, share: worldVal ? (r.obs.value_num / worldVal) * 100 : null }));
  const out = { key, year, world: worldVal, worldObs: world?.period === year ? world : null, rows };
  tableCache.set(key, out);
  return out;
}

// One commodity: all four measures plus the leaders.
export function crop(cid) {
  const c = COMMODITIES.find((x) => x.id === cid);
  if (!c) return null;
  const t = Object.fromEntries(MEASURE_IDS.map((m) => [m, cropTable(cid, m)]));
  return { ...c, slug: cropSlug(c.id), tables: t, places: new Set(MEASURE_IDS.flatMap((m) => t[m].rows.map((r) => r.entity.id))).size };
}
export const crops = () => COMMODITIES.map((c) => crop(c.id));

// One place: each commodity it produces, uses or trades, with its world rank per measure.
export function placeFood(id) {
  const year = foodYear();
  if (!year) return null;
  const out = [];
  for (const c of COMMODITIES) {
    const row = { crop: c, slug: cropSlug(c.id) };
    let any = false;
    for (const m of MEASURE_IDS) {
      const obs = currentValue(id, fieldKey(c.id, m));
      if (obs?.period === year && obs.value_num > 0) {
        const t = cropTable(c.id, m);
        const hit = t.rows.find((r) => r.entity.id === id);
        row[m] = { obs, value: obs.value_num, rank: hit?.rank ?? null, of: t.rows.length, share: hit?.share ?? null };
        any = true;
      }
    }
    if (any) out.push(row);
  }
  if (!out.length) return null;
  // Biggest commodities first: by the larger of production and use, in tonnes.
  const size = (r) => Math.max(r.production?.value ?? 0, r.consumption?.value ?? 0, r.imports?.value ?? 0, r.exports?.value ?? 0);
  out.sort((a, b) => size(b) - size(a));
  const net = (r) => (r.exports?.value ?? 0) - (r.imports?.value ?? 0);
  return {
    entity: getEntity(id), year, rows: out,
    // Where the place is among the world's top 10 (production or exports or imports).
    topRanks: out.flatMap((r) => ['production', 'exports', 'imports'].filter((m) => r[m]?.rank && r[m].rank <= 10).map((m) => ({ crop: r.crop, slug: r.slug, measure: m, rank: r[m].rank }))).sort((a, b) => a.rank - b.rank),
    netExporter: out.filter((r) => net(r) > 0 && r.exports?.value >= 10000).sort((a, b) => net(b) - net(a)).map((r) => r.crop),
    netImporter: out.filter((r) => net(r) < 0 && r.imports?.value >= 10000).sort((a, b) => net(a) - net(b)).map((r) => r.crop),
  };
}

// EU member states: USDA counts most EU crops as one place.
let euSet;
export const inEu = (id) => (euSet ??= new Set(groupMembers('european-union').map((m) => m.entity.id))).has(id);

// Places with a food section (for sitemaps and tests).
export const foodPlaces = () => getEntities().filter((e) => e.kind !== 'world' && placeFood(e.id));

// Plain rows for the API and Markdown.
export function cropApiRows(cid, measure, n = Infinity) {
  const t = cropTable(cid, measure);
  return t.rows.slice(0, n).map((r) => ({ rank: r.rank, id: r.entity.id, name: r.entity.name, tonnes: r.value, share_of_world_pct: r.share == null ? null : Math.round(r.share * 10) / 10 }));
}
