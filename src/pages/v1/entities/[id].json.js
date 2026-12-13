import { getEntities, getEntity, currentValues, getField, fact, CATEGORIES, getSources, getLicenses, getMedia, SITE } from '../../../lib/data.js';
import { translatedLangs } from '../../../i18n/strings/index.js';
import { placeName, capitalName } from '../../../i18n/names.js';
import { changesOf, changeForApi } from '../../../lib/changes.js';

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
    // The name, capital and page in each translated language (names: Unicode CLDR; capitals: Wikidata).
    i18n: Object.fromEntries(translatedLangs().map((l) => [l, { name: placeName(e, l), ...(e.capital ? { capital: capitalName(e, l) } : {}), url: `${SITE}/${l}/country/${e.id}/` }])),
    facts,
    // Images, each with its creator, source and license (CC BY-SA photos keep that license).
    images: Object.values(getMedia(e.id)).map(({ entity_id, ...m }) => ({ ...m, url: `${SITE}${m.path}`, ...(m.path_small ? { url_small: `${SITE}${m.path_small}` } : {}) })),
    // Values that a newer or revised figure replaced, newest first, with both sides cited.
    changes: changesOf(e.id).map(changeForApi),
    sources: used.map(({ dir, ...s }) => ({ ...s, license: getLicenses().get(s.license_id) })),
  };
  return new Response(JSON.stringify(body));
}
