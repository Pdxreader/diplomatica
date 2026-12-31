// The <lastmod> each sitemap URL reports: the date its content really last changed.
//
// Until Dec 2026 every page except country pages carried the build date, and the site rebuilds
// at least daily (finance rates), so ~9,000 URLs claimed to change every day. Bing and Google
// both say they stop trusting lastmod when it moves without the page changing, and Bing had
// crawled only ~400 of 11,900 sitemap URLs. Now each page reports the date of the data it shows:
//   - country-scoped pages: the country's newest fact check (countryUpdated)
//   - rankings and field pages: the newest check of that field in any country
//   - pages built from one dataset (airports, holidays, food, time, advisories, sanctions):
//     the date that dataset was last checked
//   - hubs, list guides and change feeds: the newest fact check anywhere
//   - finance pages: the build date, because rates really change every day
//   - pages with no data date (lessons, brand, about...): no lastmod at all, which is honest
// Translated pages (/es/ /ja/ ...) report the same date as the English page.
import { PRESS_MODIFIED } from './press.js';
import { getEntities, getEntity, getSources, currentValue } from './data.js';
import { BUILD_DATE, POLICY_DATE, countryUpdated } from './seo.js';
import { ANALYSIS_DATE, analysisPairs, analysisAirports, analysisGroups, analysisCountries, analysisGuides } from './analysis.js';
import { TRENDS_DATE, pairTrends } from './pair-trends.js';
import { LIST_PATHS } from './list-guide-paths.js';
import { FIXLINKS_MODIFIED } from './guides-data.js';
import { getPair, VERSUS_MODIFIED } from './versus.js';
import { AUDIT_PATH, AUDIT_CHECKED } from './factbook-audit.js';
import { BULK_PAGE_MODIFIED } from './bulk-license.js';
import { translatedLangs } from '../i18n/strings/index.js';

const once = (fn) => { let v; let done = false; return () => (done ? v : ((done = true), (v = fn()))); };
const max = (dates) => dates.filter(Boolean).reduce((a, b) => (a == null || b > a ? b : a), null);

/** Newest fact check across every country and territory. */
export const dataDate = once(() => max(getEntities().map((e) => countryUpdated(e.id))));

const fieldDates = new Map();
/** Newest check of one field in any country. */
export function fieldUpdated(key) {
  if (!fieldDates.has(key)) {
    fieldDates.set(key, max(getEntities().map((e) => currentValue(e.id, key)?.retrieved_at?.slice(0, 10))));
  }
  return fieldDates.get(key);
}

/** The date one or more datasets were last checked (source.json last_checked). */
export const sourceDate = (...ids) => max(ids.map((id) => getSources().get(id)?.last_checked));

const ADVISORY_SOURCES = ['advisory-consensus', 'us-state-travel', 'uk-fcdo-travel', 'ca-travel-advice', 'jp-mofa-anzen', 'nl-reisadvies', 'nz-safetravel', 'fr-conseils-voyageurs', 'tw-boca-travel'];
const SANCTIONS_SOURCES = ['sanctions-regimes', 'ofac-sdn', 'uk-sanctions-list'];
// Hand-written comparison of other sites: the date its text last changed.
export const ALTERNATIVES_MODIFIED = '2026-12-28';
const POLICY_PAGES = new Set(['/privacy/', '/terms/', '/accessibility/', '/corrections/']);
// Pages whose content follows the whole dataset: home, hubs, list guides, change feeds.
const DATA_PAGES = /^\/(?:|countries\/|rank\/|fields\/|data\/|groups\/(?:[^/]+\/)?|compare\/|security\/(?:monitor\/)?|military-service\/|conflicts\/|risk\/|world-monitor\/|freshness\/|cia-world-factbook\/|countries-by-continent\/|capital-cities\/|country-codes\/|[a-z-]*countr[a-z-]*\/|largest-economies-in-the-world\/|richest-countries-in-the-world\/|smallest-countries-in-the-world\/|landlocked-countries\/|most-populous-countries\/|life-expectancy-by-country\/|extreme-poverty-by-country\/)$/;

let langPrefix;
const stripLang = (p) => {
  langPrefix ??= new RegExp(`^/(?:${translatedLangs().join('|')})(?=/)`);
  return p.replace(langPrefix, '');
};

/** The lastmod for a site path such as /country/japan/ or /ja/rank/people.population/, or null. */
export function pageLastmod(path) {
  const p = stripLang(path);
  let m;
  if ((m = p.match(/^\/country\/([^/]+)\/(security\/)?$/))) return max([countryUpdated(m[1]), !m[2] && analysisCountries().includes(m[1]) && ANALYSIS_DATE]);
  if ((m = p.match(/^\/compare\/([^/]+)\/$/))) {
    const pair = getPair(m[1]);
    if (pair) return max([countryUpdated(pair.a.id), countryUpdated(pair.b.id), VERSUS_MODIFIED, analysisPairs().includes(m[1]) && ANALYSIS_DATE, pairTrends(m[1]) && TRENDS_DATE]);
  }
  if ((m = p.match(/^\/(?:rank|field)\/([^/]+)\/$/))) return fieldUpdated(m[1]) ?? dataDate();
  if (/^\/(?:finance|currencies|crypto)\//.test(p)) return BUILD_DATE;
  // Pages with written analysis also carry the date it was written.
  if ((m = p.match(/^\/airports\/(?:([^/]+)\/)?$/))) return max([sourceDate('ourairports'), analysisAirports().includes(m[1]) && ANALYSIS_DATE]);
  if ((m = p.match(/^\/groups\/([^/]+)\/$/))) return max([dataDate(), analysisGroups().includes(m[1]) && ANALYSIS_DATE]);
  if (/^\/holidays\//.test(p) || /^\/business-day-api\//.test(p)) return sourceDate('public-holidays', 'official-holiday-notices', 'cn-state-council-holidays');
  if (/^\/time\//.test(p)) return sourceDate('iana-tz');
  if (/^\/food\//.test(p)) return sourceDate('usda-psd');
  if (/^\/travel-advisories\//.test(p)) return sourceDate(...ADVISORY_SOURCES);
  if ((m = p.match(/^\/sanctions\/(?:([^/]+)\/)?$/))) return max([sourceDate(...SANCTIONS_SOURCES), m[1] && getEntity(m[1]) ? countryUpdated(m[1]) : null]);
  if (p === '/cia-world-factbook-alternatives/') return ALTERNATIVES_MODIFIED;
  if (p === '/fix-cia-world-factbook-links/') return FIXLINKS_MODIFIED;
  if (p === '/press/') return PRESS_MODIFIED;
  if (p === AUDIT_PATH) return AUDIT_CHECKED;
  if (POLICY_PAGES.has(p)) return POLICY_DATE;
  // The bulk data license page counts the resale-safe facts, so it follows the data
  // and its own edits.
  if (p === '/bulk-data-license/') return max([dataDate(), BULK_PAGE_MODIFIED]);
  if (DATA_PAGES.test(p)) return max([dataDate(), analysisGuides().some((k) => LIST_PATHS[k] === p) && ANALYSIS_DATE]);
  return null;
}

/** The <lastmod> a child sitemap reports in the index: the newest lastmod among its URLs, or null. */
export const childLastmod = (paths) => max(paths.map(pageLastmod));
