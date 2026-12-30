// The audit of the final CIA World Factbook (see /cia-world-factbook-errors/).
import { auditJson } from '../../lib/factbook-audit.js';
export function GET() {
  return new Response(JSON.stringify(auditJson(), null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
