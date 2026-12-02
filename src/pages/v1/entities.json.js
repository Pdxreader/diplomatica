import { getEntities, entitySummary, SITE } from '../../lib/data.js';

export function GET() {
  const data = getEntities().map(entitySummary);
  return new Response(JSON.stringify({ count: data.length, docs: `${SITE}/data/`, data }));
}
