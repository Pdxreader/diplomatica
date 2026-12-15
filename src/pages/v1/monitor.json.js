// World Monitor events, newest first: leader changes, travel advisory changes, sanctions
// updates, new sources and data refreshes. Each event lists the changes behind it, each
// with both values, periods, sources and licenses. `section` is "main" (World Monitor)
// or "security" (Security Monitor: sanctions, military and conflict data).
import { SITE } from '../../lib/data.js';
import { monitorEvents, eventForApi, MONITOR_PATH, SECURITY_MONITOR_PATH } from '../../lib/monitor.js';
import { describeEvent } from '../../i18n/monitor.js';
import { changesSince } from '../../lib/changes.js';

export function GET() {
  const all = monitorEvents();
  return new Response(JSON.stringify({
    description: 'What changed in Diplomatica country data, newest first: leader changes, travel advisories, sanctions, new sources and data refreshes. Each event lists the changes behind it with both values, periods, sources and licenses.',
    pages: { main: `${SITE}${MONITOR_PATH}`, security: `${SITE}${SECURITY_MONITOR_PATH}` },
    feeds: {
      rss: `${SITE}${MONITOR_PATH}feed.xml`, json_feed: `${SITE}${MONITOR_PATH}feed.json`,
      security_rss: `${SITE}${SECURITY_MONITOR_PATH}feed.xml`, security_json_feed: `${SITE}${SECURITY_MONITOR_PATH}feed.json`,
    },
    since: changesSince(),
    types: { leader: 'head of state or government changed', advisory: 'US or UK travel advisory changed', sanctions: 'a sanctions field changed for a place', source: 'new source datasets added', update: 'figures from one source updated on one day' },
    license: { content: 'CC BY 4.0 (Diplomatica); each value keeps its own source license, listed with it' },
    total: all.length,
    data: all.map((ev) => eventForApi(ev, describeEvent('en', ev))),
  }));
}
