import { getSources, getLicenses } from '../../lib/data.js';

export function GET() {
  const data = [...getSources().values()].map(({ dir, ...s }) => ({ ...s, license: getLicenses().get(s.license_id) ?? null }));
  return new Response(JSON.stringify({ count: data.length, data }));
}
