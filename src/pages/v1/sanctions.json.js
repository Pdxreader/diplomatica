// Sanctions by country: US (OFAC), UK and UN Security Council programs named for each
// place, with links, and counts of list entries with an address there. No names of
// listed people are included.
import { sanctionsSource, sanctionsTable, regimes } from '../../lib/sanctions.js';
import { SITE } from '../../lib/data.js';

const obs = (o) => (o ? { value: o.value_num, retrieved_at: o.retrieved_at, source_id: o.source_id, license_id: o.license_id, url: o.url } : null);
export function GET() {
  const S = sanctionsSource();
  const data = sanctionsTable().map((p) => ({
    entity_id: p.entity.id, name: p.entity.name, url: p.count ? `${SITE}/sanctions/${p.entity.id}/` : `${SITE}/country/${p.entity.id}/security/#sanctions`,
    country_programs: p.count,
    programs: { un: p.un.map((r) => r.id), uk: p.uk.map((r) => r.id), us: p.us.map((r) => r.id) },
    us_sdn_entries_with_address: obs(p.sdn),
    uk_list_entries_with_address: obs(p.ukList),
  }));
  return new Response(JSON.stringify({
    about: 'US (OFAC), UK and UN Security Council sanctions programs and the countries or territories they are named for (compiled by Diplomatica, CC0), plus counts of SDN list (public domain) and UK Sanctions List (OGL v3.0) entries with an address in each place. Reference only, not legal advice; EU sanctions not included.',
    checked: S.checked,
    lists: S.lists,
    cite: `Diplomatica Factbook, "Sanctions by country", ${SITE}/sanctions/ (programs checked ${S.checked}).`,
    programs: regimes().map(({ id, authority, name, url, targets, note }) => ({ id, authority, name, url, targets, ...(note ? { note } : {}) })),
    count: data.length,
    data,
  }));
}
