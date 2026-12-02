import { publicFields, getField, getEntities, currentValue, fact, SITE } from '../../../lib/data.js';

export function getStaticPaths() {
  return publicFields().map((f) => ({ params: { key: f.key } }));
}

export function GET({ params }) {
  const { order, count, ...f } = getField(params.key);
  const data = getEntities().map((e) => [e, currentValue(e.id, f.key)]).filter(([, o]) => o).map(([e, o]) => fact(e, o));
  return new Response(JSON.stringify({ field: { ...f, url: `${SITE}/field/${f.key}/` }, count: data.length, data }));
}
