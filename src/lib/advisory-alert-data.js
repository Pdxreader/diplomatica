// Build-time data for the travel advisory alerts: the rows of /v1/advisories/alerts.json,
// place names in every language (for the feeds and the alert feed function), and the
// static world feeds. See src/lib/alert-feed.js for the feed format.
import { advisoryPlaces, advisoryAlerts, activeIssuers, issuerSource, historySince, advisoriesAsOf, SCALE_NOTE } from './advisories.js';
import { placeName } from '../i18n/names.js';
import { alertLangs } from '../i18n/advisory-alerts.js';
import { renderAlertFeed } from './alert-feed.js';
import { SITE } from './data.js';

let names;
export function alertPlaceNames() {
  if (names) return names;
  names = {};
  for (const p of advisoryPlaces()) names[p.entity.id] = Object.fromEntries(alertLangs().map((l) => [l, l === 'en' ? p.entity.name : placeName(p.entity, l)]));
  return names;
}

export function alertsApi() {
  return {
    url: `${SITE}/v1/advisories/alerts.json`, page: `${SITE}/travel-advisories/alerts/`, history_since: historySince(), retrieved_at: advisoriesAsOf(),
    kinds: { raised: 'a government raised its level (own scale or shared scale)', lowered: 'a government lowered its level', regional: 'parts of the country now have a different level, or no longer do', updated: 'advice reissued with a new date, level unchanged' },
    scale: SCALE_NOTE, issuers: activeIssuers().map(issuerSource),
    feeds: { rss: `${SITE}/travel-advisories/alerts/feed.xml`, json: `${SITE}/travel-advisories/alerts/feed.json`, country_rss: `${SITE}/v1/advisories/alerts/{id}.xml`, country_json: `${SITE}/v1/advisories/alerts/{id}.json`, all_rss: `${SITE}/v1/advisories/alerts/all.xml`, params: 'levels=1 (level changes only), issuer=us,uk,ca,jp,nl,nz,fr,tw, lang=en|es|zh|ja|ko|ar|fr|pt|de' },
    cite: `Travel advisory alerts. Diplomatica Factbook, ${SITE}/travel-advisories/alerts/ (retrieved ${advisoriesAsOf()}).`,
    names: alertPlaceNames(),
    data: advisoryAlerts(),
  };
}

export function worldAlertFeed(lang, format) {
  const page = lang === 'en' ? '/travel-advisories/alerts/' : `/${lang}/travel-advisories/alerts/`;
  const f = renderAlertFeed({ format, lang, alerts: advisoryAlerts(), names: alertPlaceNames(), issuers: activeIssuers().map((i) => i.id), self: `${SITE}${page}feed.${format === 'json' ? 'json' : 'xml'}` });
  return new Response(f.body, { headers: { 'Content-Type': f.type } });
}
