// Shared JSON shapes for /v1/food.json, /v1/food/{crop}.json and the MCP get_food_trade tool.
import { crop, crops, placeFood, foodYear, foodAsOf, inEu, MEASURE_IDS, fieldKey, cropSlug } from './food.js';
import { SITE, getEntity } from './data.js';

export const FOOD_SOURCE_JSON = {
  id: 'usda-psd', publisher: 'U.S. Department of Agriculture, Foreign Agricultural Service', dataset: 'Production, Supply and Distribution (PSD) database',
  url: 'https://apps.fas.usda.gov/psdonline/', license_id: 'cc-by-4.0', license: 'CC BY 4.0 (as listed by USDA on data.gov)',
};
export const FOOD_NOTES = 'Metric tonnes. Marketing years start with each crop’s main harvest; the latest year is a USDA estimate, revised monthly. Rice is milled, cotton is lint, beef and pork are carcass weight, chicken is ready-to-cook weight, coffee is green beans. USDA reports the 27 European Union members as one place (entity european-union) for most commodities.';
const cite = (what, path) => `${what}. USDA Foreign Agricultural Service, PSD database (CC BY 4.0), marketing year ${foodYear()}, via Diplomatica Factbook, ${SITE}${path} (retrieved ${foodAsOf()}).`;

export function cropJson(cid, limit = Infinity) {
  const c = crop(cid);
  const path = `/food/${c.slug}/`;
  return {
    crop: c.id, name: c.label, group: c.group, marketing_year: foodYear(), url: `${SITE}${path}`,
    source: FOOD_SOURCE_JSON, retrieved_at: foodAsOf(), notes: [c.note, FOOD_NOTES].filter(Boolean).join(' '),
    cite: cite(`${c.label} production, use, imports and exports by country`, path),
    world_tonnes: Object.fromEntries(MEASURE_IDS.map((m) => [m, c.tables[m].world])),
    field_keys: Object.fromEntries(MEASURE_IDS.map((m) => [m, fieldKey(cid, m)])),
    rankings: Object.fromEntries(MEASURE_IDS.map((m) => [m, c.tables[m].rows.slice(0, limit).map((r) => ({
      rank: r.rank, entity_id: r.entity.id, name: r.entity.name, tonnes: r.value, share_of_world_pct: r.share == null ? null : Math.round(r.share * 10) / 10,
    }))])),
  };
}

export function hubJson() {
  return {
    about: 'Production, domestic use, imports and exports of major crops and meats by country, from the USDA Foreign Agricultural Service PSD database. One crop with full rankings: /v1/food/{crop}.json. One country: /v1/entities/{id}.json (fields agriculture.*).',
    marketing_year: foodYear(), source: FOOD_SOURCE_JSON, retrieved_at: foodAsOf(), notes: FOOD_NOTES,
    cite: cite('Crops and food trade by country', '/food/'),
    crops: crops().map((c) => ({
      crop: c.id, name: c.label, group: c.group, url: `${SITE}/food/${c.slug}/`, api: `${SITE}/v1/food/${c.slug}.json`,
      world_production_tonnes: c.tables.production.world,
      top: Object.fromEntries(MEASURE_IDS.map((m) => { const r = c.tables[m].rows[0]; return [m, r ? { entity_id: r.entity.id, name: r.entity.name, tonnes: r.value, share_of_world_pct: r.share == null ? null : Math.round(r.share * 10) / 10 } : null]; })),
    })),
  };
}

// One place, for the MCP tool.
export function placeJson(id) {
  const e = getEntity(id);
  if (!e) return null;
  const p = placeFood(e.id);
  const eu = inEu(e.id) && e.id !== 'european-union';
  return {
    entity_id: e.id, name: e.name, marketing_year: foodYear(), url: `${SITE}/country/${e.id}/#food`,
    source: FOOD_SOURCE_JSON, retrieved_at: foodAsOf(), notes: FOOD_NOTES,
    ...(eu ? { eu_note: `USDA reports most crops for the European Union as a whole; see entity european-union (${SITE}/country/european-union/#food).` } : {}),
    cite: cite(`${e.name}: crops and food trade`, `/country/${e.id}/`),
    crops: (p?.rows ?? []).map((r) => ({
      crop: r.crop.id, name: r.crop.label, url: `${SITE}/food/${cropSlug(r.crop.id)}/`,
      ...Object.fromEntries(MEASURE_IDS.filter((m) => r[m]).map((m) => [m, { tonnes: r[m].value, world_rank: r[m].rank, of: r[m].of, share_of_world_pct: r[m].share == null ? null : Math.round(r[m].share * 10) / 10 }])),
    })),
  };
}
