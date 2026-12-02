import { publicFields, SITE } from '../../lib/data.js';

export function GET() {
  const data = publicFields().map(({ order, count, ...f }) => ({ ...f, url: `${SITE}/field/${f.key}/`, api: `${SITE}/v1/fields/${f.key}.json` }));
  return new Response(JSON.stringify({ count: data.length, data }));
}
