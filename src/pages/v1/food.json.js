// Crops and food trade by country (USDA FAS PSD, CC BY 4.0): world totals and the biggest
// producer, user, importer and exporter of each crop. Full rankings: /v1/food/{crop}.json.
import { hubJson } from '../../lib/food-api.js';
export const GET = () => new Response(JSON.stringify(hubJson()));
