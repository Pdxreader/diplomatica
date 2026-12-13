// The latest changes to values shown on country pages, newest first. Each row keeps the
// previous and the current value with their periods, sources and licenses. A country's
// full log is in /v1/entities/{id}.json under "changes".
import { SITE } from '../../lib/data.js';
import { allChanges, changeForApi, changesSince } from '../../lib/changes.js';

const LIMIT = 500;
export function GET() {
  const all = allChanges();
  return new Response(JSON.stringify({
    description: 'Values shown on Diplomatica country pages that a newer or revised figure replaced, newest first.',
    page: `${SITE}/freshness/`,
    since: changesSince(),
    total: all.length,
    count: Math.min(LIMIT, all.length),
    data: all.slice(0, LIMIT).map(changeForApi),
  }));
}
