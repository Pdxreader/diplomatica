// Every travel advisory change (level or regional flag) since history began, newest first.
// GET /v1/advisories/changes?since=YYYY-MM-DD filters this file (functions/v1/advisories/).
import { advisoryChanges, historySince, issuerSource, activeIssuers, SCALE_NOTE } from '../../../lib/advisories.js';
import { SITE, getEntity } from '../../../lib/data.js';

export function GET() {
  return new Response(JSON.stringify({
    url: `${SITE}/v1/advisories/changes.json`, history_since: historySince(), scale: SCALE_NOTE, issuers: activeIssuers().map(issuerSource),
    data: advisoryChanges().map((c) => ({ ...c, name: getEntity(c.entity_id)?.name })),
  }), { headers: { 'Content-Type': 'application/json' } });
}
