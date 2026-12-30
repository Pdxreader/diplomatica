// A translated llms.txt (/es/llms.txt ...): what the site is, in the language, and where
// its translated pages are, for AI assistants answering in that language. The English
// /llms.txt stays the full guide (API, MCP server, every field).
import { SITE, getEntities } from '../../lib/data.js';
import { guideStrings } from '../../i18n/guides.js';
import { widgetStrings } from '../../i18n/widgets.js';
import { brandStrings } from '../../i18n/brand.js';
import { bulkStrings } from '../../i18n/bulk-license.js';
import { pressStrings } from '../../i18n/press.js';
import { GUIDE_PATHS } from '../../lib/guides-data.js';
import { LIST_ORDER } from '../../lib/list-guide-paths.js';
import { freshnessStrings } from '../../i18n/freshness.js';
import { siteUpdated } from '../../lib/changes.js';
import { monitorStrings } from '../../i18n/monitor.js';
import { strings, translatedLangs } from '../../i18n/strings/index.js';
import { placeName } from '../../i18n/names.js';
import { translatedRankKeys } from '../../i18n/country.js';
import { localeOf } from '../../i18n/locales.js';
import { fin } from '../../i18n/finance/index.js';
import { airportStrings } from '../../i18n/airports.js';
import { timeStrings } from '../../i18n/time.js';
import { foodStrings } from '../../i18n/food.js';
import { alertStrings } from '../../i18n/advisory-alerts.js';
import { advisoryStrings } from '../../i18n/advisories.js';
import { pricingStrings } from '../../i18n/pricing.js';
import { workdayStrings } from '../../i18n/workdays.js';
import { versusStrings } from '../../i18n/versus.js';
import { getPair } from '../../lib/versus.js';
import { FOUNDER, COMPANY } from '../../lib/seo.js';

export function getStaticPaths() {
  return translatedLangs().map((lang) => ({ params: { lang } }));
}

export function GET({ params }) {
  const { lang } = params;
  const S = strings(lang), T = S.ui, G = S.llms, F = fin(lang).llms, A = airportStrings(lang), GS = guideStrings(lang).common, GL = guideStrings(lang).links;
  const coll = new Intl.Collator(localeOf(lang).intl);
  const places = getEntities().map((e) => ({ e, n: placeName(e, lang) })).sort((a, b) => coll.compare(a.n, b.n));
  const ranks = [...translatedRankKeys(lang)].map((k) => `- ${S.fields[k]}: ${SITE}/${lang}/rank/${k}/`).join('\n');
  const body = `# Diplomatica Factbook (${localeOf(lang).name})

> ${T.homeDesc(getEntities().length)}

${G.intro} ${G.runBy(COMPANY, FOUNDER.name, `${SITE}/about/#who-runs-diplomatica`)}

## ${G.citeH}
${G.cite(SITE, lang)}

## ${G.agentsH}
- MCP: ${SITE}/mcp (${G.mcp})
- API: ${SITE}/v1/index.json (${G.api})
- ${freshnessStrings(lang).linkText}: ${SITE}/${lang}/freshness/ (API: ${SITE}/v1/freshness.json, ${SITE}/v1/changes.json)
- ${freshnessStrings(lang).stamp.logH}: ${SITE}/${lang}/freshness/#log (${freshnessStrings(lang).stamp.footer}${siteUpdated().date})
- ${monitorStrings(lang).linkText}: ${SITE}/${lang}/world-monitor/ (RSS: ${SITE}/${lang}/world-monitor/feed.xml, JSON Feed: ${SITE}/${lang}/world-monitor/feed.json, API: ${SITE}/v1/monitor.json)
- ${G.english}: ${SITE}/llms.txt

## ${GS.llmsH}
- ${GS.llmsCite}: ${SITE}/${lang}/how-to-cite-country-data/
- ${GS.llmsAi}: ${SITE}/${lang}/country-facts-api-for-ai/
- ${guideStrings(lang).fixlinks.link}: ${SITE}/${lang}${GUIDE_PATHS.fixlinks}
- ${guideStrings(lang).errors.link}: ${SITE}/${lang}${GUIDE_PATHS.errors} (CSV: ${SITE}/cia-world-factbook-errors.csv)
${['factbook', 'codes', 'capitals', 'continents', 'gdp', 'population', 'hub'].map((k) => `- ${GL[k]}: ${SITE}/${lang}${GUIDE_PATHS[k]}`).join('\n')}
${LIST_ORDER.map((k) => `- ${guideStrings(lang).lists[k].link}: ${SITE}/${lang}${GUIDE_PATHS[k]}`).join('\n')}
- ${widgetStrings(lang).llms}: ${SITE}/${lang}/widgets/
- ${brandStrings(lang).llms}: ${SITE}/${lang}/brand/
- ${bulkStrings(lang).llms}: ${SITE}/${lang}/bulk-data-license/
- ${pressStrings(lang).llms}: ${SITE}/${lang}/press/

## ${F.h}
- ${F.hub}: ${SITE}/${lang}/finance/
- ${F.currencies}: ${SITE}/${lang}/currencies/ (API: ${SITE}/v1/currencies.json)
- ${F.currency} ${SITE}/${lang}/currencies/eur/, ${SITE}/${lang}/currencies/convert/usd-to-eur/
- ${F.crypto} ${SITE}/${lang}/crypto/bitcoin/

## ${A.section}
- ${A.hubH1}: ${SITE}/${lang}/airports/ (API: ${SITE}/v1/airports.json)
- ${A.countryH1(placeName(getEntities().find((e) => e.id === 'japan'), lang))}: ${SITE}/${lang}/airports/japan/

## ${timeStrings(lang).section}
- ${timeStrings(lang).hubH1}: ${SITE}/${lang}/time/ (API: ${SITE}/v1/time.json)
- ${timeStrings(lang).utcH1}: ${SITE}/${lang}/time/utc/
- ${timeStrings(lang).plH1}: ${SITE}/${lang}/time/meeting-planner/
- ${timeStrings(lang).placeH1(placeName(getEntities().find((e) => e.id === 'japan'), lang))}: ${SITE}/${lang}/time/japan/

## ${foodStrings(lang).section}
- ${foodStrings(lang).hubH1}: ${SITE}/${lang}/food/ (API: ${SITE}/v1/food.json)
- ${foodStrings(lang).cropH1(foodStrings(lang).crop.wheat)}: ${SITE}/${lang}/food/wheat/ (API: ${SITE}/v1/food/wheat.json)

## ${advisoryStrings(lang).section}
- ${advisoryStrings(lang).h1}: ${SITE}/${lang}/travel-advisories/ (API: ${SITE}/v1/advisories.json)
- ${alertStrings(lang).h1}: ${SITE}/${lang}/travel-advisories/alerts/ (RSS: ${SITE}/${lang}/travel-advisories/alerts/feed.xml; API: ${SITE}/v1/advisories/alerts.json)

## ${workdayStrings(lang).section}
- ${workdayStrings(lang).h1}: ${SITE}/${lang}/business-day-api/ (API: ${SITE}/v1/workdays/china/check?date=2027-01-31, ${SITE}/v1/calendars/china.json)
- ${pricingStrings(lang).h1}: ${SITE}/${lang}/pricing/

## ${versusStrings(lang).section}
- ${versusStrings(lang).hubH1}: ${SITE}/${lang}/compare/ (API: ${SITE}/v1/compare.json)
- ${versusStrings(lang).pairH1(placeName(getPair('japan-vs-south-korea').a, lang), placeName(getPair('japan-vs-south-korea').b, lang))}: ${SITE}/${lang}/compare/japan-vs-south-korea/

## ${T.nav.rank}
${ranks}

## ${T.nav.countries}
${places.map(({ e, n }) => `- [${n}](${SITE}/${lang}/country/${e.id}/)${n !== e.name ? ` (${e.name})` : ''}`).join('\n')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
