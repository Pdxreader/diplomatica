// The audit of the final CIA World Factbook as CSV: confirmed lines only, CC BY 4.0.
import { auditCsv } from '../lib/factbook-audit.js';
export function GET() {
  return new Response(auditCsv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
}
