import { getFields, getField, ranking, fact, SITE } from '../../../../lib/data.js';

export function getStaticPaths() {
  return getFields().filter((f) => f.rankable && f.tier !== 'premium').map((f) => ({ params: { key: f.key } }));
}

export function GET({ params }) {
  const { order, count, ...f } = getField(params.key);
  const data = ranking(f.key).map((r) => ({ rank: r.rank, ...fact(r.entity, r.obs) }));
  return new Response(JSON.stringify({ field: { ...f, url: `${SITE}/rank/${f.key}/` }, scope: 'sovereign states', order: 'descending by value_num', count: data.length, data }));
}
