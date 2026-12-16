// Crops and food trade for every place USDA reports (USDA FAS PSD, CC BY 4.0), with world
// ranks: one file, so the MCP get_food_trade tool can answer "what does Egypt import?".
import { foodPlaces, foodYear, foodAsOf } from '../../../lib/food.js';
import { placeJson, FOOD_SOURCE_JSON, FOOD_NOTES } from '../../../lib/food-api.js';
import { SITE } from '../../../lib/data.js';

export function GET() {
  const data = foodPlaces().map((e) => { const { source, notes, retrieved_at, marketing_year, ...p } = placeJson(e.id); return p; });
  return new Response(JSON.stringify({
    about: 'Production, domestic use, imports and exports of major crops and meats for each place, in tonnes, with world rank and share of the world total.',
    marketing_year: foodYear(), source: FOOD_SOURCE_JSON, retrieved_at: foodAsOf(), notes: FOOD_NOTES,
    cite: `Crops and food trade by country. USDA Foreign Agricultural Service, PSD database (CC BY 4.0), marketing year ${foodYear()}, via Diplomatica Factbook, ${SITE}/food/ (retrieved ${foodAsOf()}).`,
    count: data.length, data,
  }));
}
