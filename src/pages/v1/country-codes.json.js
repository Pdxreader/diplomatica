// Country codes as JSON (see /country-codes/): ISO 3166-1, UN M49 and CIA GEC.
import { codeRows } from '../../lib/guides-data.js';
import { SITE } from '../../lib/data.js';
export function GET() {
  const body = {
    description: 'ISO 3166-1 alpha-2, alpha-3 and numeric codes, UN M49 codes and CIA World Factbook GEC codes for countries and territories. ISO codes: ISO 3166 Maintenance Agency; M49: UN Statistics Division; GEC: CIA World Factbook (final edition, public domain). Codes are identifiers, not statements about status.',
    url: `${SITE}/country-codes/`,
    csv: `${SITE}/country-codes.csv`,
    places: codeRows().map((r) => ({ id: r.e.id, name: r.e.name, kind: r.e.kind, iso2: r.iso2 || null, iso3: r.iso3 || null, iso_numeric: r.num || null, un_m49: r.m49 || null, gec: r.gec || null, url: `${SITE}/country/${r.e.id}/` })),
  };
  return new Response(JSON.stringify(body));
}
