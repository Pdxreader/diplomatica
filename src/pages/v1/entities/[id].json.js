import { getEntities, getEntity, currentValues, getField, fact, CATEGORIES, getSources, getLicenses, SITE } from '../../../lib/data.js';

export function getStaticPaths() {
  return getEntities().map((e) => ({ params: { id: e.id } }));
}

export function GET({ params }) {
  const e = getEntity(params.id);
  const values = [...currentValues(e.id).values()];
  const facts = {};
  for (const c of CATEGORIES) {
    const rows = values
      .filter((o) => getField(o.field_key)?.category === c.id)
      .sort((a, b) => (getField(a.field_key).order ?? 1e6) - (getField(b.field_key).order ?? 1e6))
      .map((o) => fact(e, o));
    if (rows.length) facts[c.id] = rows;
  }
  const used = [...new Set(values.map((o) => o.source_id))].map((id) => getSources().get(id)).filter(Boolean);
  const body = {
    entity: e,
    url: `${SITE}/country/${e.id}/`,
    facts,
    sources: used.map(({ dir, ...s }) => ({ ...s, license: getLicenses().get(s.license_id) })),
  };
  return new Response(JSON.stringify(body));
}
