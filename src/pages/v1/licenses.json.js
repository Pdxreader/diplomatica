import { getLicenses } from '../../lib/data.js';

export function GET() {
  const data = [...getLicenses().values()];
  return new Response(JSON.stringify({ count: data.length, data }));
}
