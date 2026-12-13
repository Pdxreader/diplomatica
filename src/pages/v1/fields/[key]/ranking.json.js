import { getFields, getField, ranking, fact, SITE } from '../../../../lib/data.js';
import { yearMix } from '../../../../i18n/quality.js';

export function getStaticPaths() {
  return getFields().filter((f) => f.rankable && f.tier !== 'premium').map((f) => ({ params: { key: f.key } }));
}

export function GET({ params }) {
  const { order, count, ...f } = getField(params.key);
  const rows = ranking(f.key);
  const data = rows.map((r) => ({ rank: r.rank, ...fact(r.entity, r.obs) }));
  // Countries' latest values can describe different years and come from different publishers.
  const mix = yearMix(rows);
  const periods = mix
    ? { mixed: true, distinct_years: mix.years, earliest: mix.lo, latest: mix.hi, most_common_year: mix.top, count_most_common_year: mix.nTop, note: 'Each row is that country\'s latest value, so rows can describe different years. Check each row\'s period before comparing close values.' }
    : { mixed: false };
  const publishers = new Set(rows.map((r) => r.obs.source_id)).size;
  return new Response(JSON.stringify({ field: { ...f, url: `${SITE}/rank/${f.key}/` }, scope: 'sovereign states', order: 'descending by value_num', count: data.length, periods, source_count: publishers, data }));
}
