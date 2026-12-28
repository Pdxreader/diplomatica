// Every travel advisory alert since tracking began (level changes and reissued advice),
// newest first, with place names in every language. The alert feed function
// (/v1/advisories/alerts/{id|all}.xml|json) filters this file.
import { alertsApi } from '../../../lib/advisory-alert-data.js';
export const GET = () => new Response(JSON.stringify(alertsApi()), { headers: { 'Content-Type': 'application/json' } });
