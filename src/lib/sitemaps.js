// The site's URL list, grouped for the sitemap index and IndexNow.
import { PRICING_IMAGE_PATH } from './pricing-image.js';
import { getEntities, publicFields, getMedia, getGroups, groupMembers, currentValues, isSecurityKey, securityPath } from './data.js';
import { holidayYears } from './holidays.js';
import { LESSONS } from './lessons.js';
import { QUIZ_LEVELS, practiceTests, decks } from './quiz.js';
import { getCurrencies, getCoins, pairPaths } from './finance.js';
import { airportPlaces } from './airports.js';
import { COMMODITIES, cropSlug } from './food.js';
import { cropImagePath, HUB_IMAGE_PATH as FOOD_HUB_IMAGE } from './food-images.js';
import { ADVISORY_MAP_PATH, ALERT_MAP_PATH } from './advisories.js';
import { CHANGES_MAP_PATH } from './changes.js';
import { getPairs } from './versus.js';
import { pairChart, groupChart, placeChart } from './analysis.js';
import { trendChart } from './pair-trends.js';
import { sanctionsPages } from './sanctions.js';
import { translatedLangs } from '../i18n/strings/index.js';
import { GUIDE_PATHS } from './guides-data.js';
import { CIA_LINKS_IMAGE_PATH, CIA_PAGE_CHECK_IMAGE_PATH } from './cia-links-image.js';
import { AUDIT_IMAGE_PATH } from './factbook-audit.js';
import { LIST_ORDER, LIST_PATHS, LIST_CARDS } from './list-guide-paths.js';
import { BRAND_CARD, X_HEADER } from './brand.js';
import { BULK_PATH, BULK_IMAGE_PATH, BULK_ROWS_IMAGE_PATH, BULK_DIAGRAM_PATH, BULK_HERO } from './bulk-license.js';
const BULK_IMAGES = [BULK_HERO.path, BULK_DIAGRAM_PATH, BULK_ROWS_IMAGE_PATH, BULK_IMAGE_PATH];
import { pressImages } from './press.js';
import { timePlaces, TIME_MAP_PATH, PLANNER_IMAGE_PATH } from './world-time.js';
import { TIME_CITIES, TIME_TRANSLATED_RE } from './time-paths.js';
// Brand guide images for the image sitemap (share card, X header, horizontal logo).
const BRAND_IMAGES = [BRAND_CARD.path, X_HEADER.path, '/brand/diplomatica-logo-horizontal-on-light.png'];
// Guides beyond the first two (how to cite, API for AI), and the guides hub.
const GUIDE_EXTRA = ['hub', 'factbook', 'fixlinks', 'errors', 'codes', 'capitals', 'continents', 'gdp', 'population', ...LIST_ORDER].map((k) => GUIDE_PATHS[k]);
import { translatedRankKeys } from '../i18n/country.js';
import { fieldPage, securityIndexable, airportsIndexable, versusIndexable } from './index-policy.js';
import { holidayImagePath, airportImage, continentIds, continentImagePath, CAPITALS_IMAGE_PATH, fieldImagePath, lessonImage, REGIONS_IMAGE_PATH, CODES_IMAGE_PATH } from './page-images.js';
const mapOf = (id) => { const m = getMedia(id).locator_map; return m ? [m.path] : []; };

// Drawn maps on guide pages, for the image sitemap (same images in every language).
// List guides show their share card (a data map) as the page's content image.
const LIST_CARD_OF = new Map(LIST_ORDER.map((k) => [LIST_PATHS[k], `/media/cards/${LIST_CARDS[k]}.jpg`]));
const GUIDE_KEY_OF = new Map(LIST_ORDER.map((k) => [LIST_PATHS[k], k]));
// The chart in the written analysis, on the country pages and list guides that have one.
const placeChartOf = (kind, id) => { const c = id && placeChart(kind, id); return c ? [c.path] : []; };
const guideImages = (p) => (p === GUIDE_PATHS.fixlinks ? [CIA_LINKS_IMAGE_PATH, CIA_PAGE_CHECK_IMAGE_PATH] : p === GUIDE_PATHS.errors ? [AUDIT_IMAGE_PATH] : p === GUIDE_PATHS.continents ? continentIds().map(continentImagePath) : p === GUIDE_PATHS.capitals ? [CAPITALS_IMAGE_PATH] : LIST_CARD_OF.has(p) ? [LIST_CARD_OF.get(p), ...placeChartOf('guides', GUIDE_KEY_OF.get(p))] : []);

// One sitemap per translated language (/es/, /ja/ ...): home, countries, country pages, rankings and finance.
const translated = (lang) => () => [
  [`/${lang}/`, 0.9], [`/${lang}/countries/`, 0.8], [`/${lang}/rank/`, 0.7],
  ...getEntities().map((e) => [`/${lang}/country/${e.id}/`, e.kind === 'sovereign' ? 0.8 : 0.6, placeChartOf('countries', e.id)]),
  ...[...translatedRankKeys(lang)].map((k) => [`/${lang}/rank/${k}/`, 0.7]),
  // World Finance in the language.
  ...SITEMAPS_FINANCE().map(([p, pr]) => [`/${lang}${p}`, Math.max(0.3, pr - 0.1)]),
  // Guides in the language.
  [`/${lang}/how-to-cite-country-data/`, 0.7], [`/${lang}/country-facts-api-for-ai/`, 0.6], ...GUIDE_EXTRA.map((p) => [`/${lang}${p}`, 0.6, guideImages(p)]), [`/${lang}/widgets/`, 0.6], [`/${lang}/brand/`, 0.4, BRAND_IMAGES], [`/${lang}/press/`, 0.4, pressImages()], [`/${lang}${BULK_PATH}`, 0.4, BULK_IMAGES],
  [`/${lang}/freshness/`, 0.5, [CHANGES_MAP_PATH]],
  // Travel advisories and the business-day API in the language (same drawn images as English).
  [`/${lang}/travel-advisories/`, 0.7, [ADVISORY_MAP_PATH]], [`/${lang}/travel-advisories/alerts/`, 0.6, [ALERT_MAP_PATH]], [`/${lang}/business-day-api/`, 0.6, [holidayImagePath('china', 2027)]], [`/${lang}/pricing/`, 0.5, [PRICING_IMAGE_PATH, '/media/cards/pricing.jpg']],
  // Country vs country pages in the language.
  ...SITEMAPS.compare().map(([p, pr, im]) => [`/${lang}${p}`, Math.max(0.3, pr - 0.1), im ?? []]),
  // Airports in the language.
  ...SITEMAPS.airports().map(([p, pr, img]) => [`/${lang}${p}`, Math.max(0.3, pr - 0.1), img]),
  // Crops and food trade in the language (same drawn maps as English).
  ...SITEMAPS.food().map(([p, pr, img]) => [`/${lang}${p}`, Math.max(0.3, pr - 0.1), img]),
  // World clock in the language: hub, UTC, planner and the translated time pages.
  ...SITEMAPS.time().filter(([p]) => TIME_TRANSLATED_RE.test(p)).map(([p, pr, img]) => [`/${lang}${p}`, Math.max(0.3, pr - 0.1), img]),
];

// Images listed for each country page in the image sitemap: photo, map, flag.
const IMAGE_KINDS = ['photo', 'locator_map', 'flag'];
const imagesOf = (id) => { const m = getMedia(id); return IMAGE_KINDS.filter((k) => m[k]).map((k) => m[k].path); };

const SITEMAPS_FINANCE = () => SITEMAPS.finance();

export const SITEMAPS = {
  pages: () => [
    ['/', 1.0], ['/countries/', 0.9], ['/rank/', 0.8], ['/fields/', 0.7], ['/data/', 0.8], ['/cia-world-factbook/', 0.8], ['/cia-world-factbook-alternatives/', 0.7], ['/mcp-server/', 0.6], ['/how-to-cite-country-data/', 0.8], ['/country-facts-api-for-ai/', 0.7], ...GUIDE_EXTRA.map((p) => [p, 0.7, guideImages(p)]),
    ['/widgets/', 0.7], ['/holidays/', 0.8], ['/travel-advisories/', 0.8, [ADVISORY_MAP_PATH]], ['/travel-advisories/alerts/', 0.7, [ALERT_MAP_PATH]], ['/business-day-api/', 0.7, [holidayImagePath('china', 2027)]], ['/pricing/', 0.6, [PRICING_IMAGE_PATH, '/media/cards/pricing.jpg']], ['/security/', 0.8], ['/military-service/', 0.8], ['/conflicts/', 0.8], ['/risk/', 0.8], ['/sanctions/', 0.8], ['/groups/', 0.8], ['/teach/', 0.8], ['/freshness/', 0.6, [CHANGES_MAP_PATH]], ['/sources/', 0.5], ['/methodology/', 0.5], ['/about/', 0.4], ['/brand/', 0.5, BRAND_IMAGES], ['/press/', 0.5, pressImages()], [BULK_PATH, 0.5, BULK_IMAGES],
    ['/image-credits/', 0.3], ['/corrections/', 0.3], ['/contact/', 0.3], ['/accessibility/', 0.2],
    ['/privacy/', 0.2], ['/terms/', 0.2],
  ],
  countries: () => getEntities().map((e) => [`/country/${e.id}/`, e.kind === 'sovereign' ? 0.9 : 0.7, [...imagesOf(e.id), ...placeChartOf('countries', e.id)]]),
  // Sanctions programs named for each country (security section).
  sanctions: () => sanctionsPages().map((p) => [`/sanctions/${p.entity.id}/`, 0.7, mapOf(p.entity.id)]),
  // Each country's Security and conflict page (military, conflict, risk).
  security: () => getEntities().filter((e) => [...currentValues(e.id).keys()].some(isSecurityKey) && securityIndexable(e.id)).map((e) => [securityPath(e), e.kind === 'sovereign' ? 0.7 : 0.5, mapOf(e.id)]),
  rankings: () => publicFields().filter((f) => f.rankable).map((f) => [`/rank/${f.key}/`, 0.8]),
  // World Monitor in every language, and the English Security Monitor (security section).
  monitor: () => [['/world-monitor/', 0.7], ...translatedLangs().map((l) => [`/${l}/world-monitor/`, 0.6]), ['/security/monitor/', 0.6]],
  holidays: () => [...holidayYears()].flatMap(([id, ys]) => [...ys.keys()].filter((y) => ys.get(y).rows.length).map((y) => [`/holidays/${id}/${y}/`, 0.7, [holidayImagePath(id, y)]])),
  groups: () => getGroups().filter((g) => groupMembers(g.slug).length).map((g) => [`/groups/${g.slug}/`, 0.8, groupChart(g.slug) ? [groupChart(g.slug).path] : []]),
  lessons: () => [
    ...LESSONS.map((l) => [`/teach/${l.slug}/`, 0.7, lessonImage(l) ? [lessonImage(l).path] : []]),
    ['/teach/quiz/', 0.8],
    ...QUIZ_LEVELS.flatMap((lv) => [
      [`/teach/quiz/${lv.id}/`, 0.8], [`/teach/quiz/${lv.id}/study-guide/`, 0.7], [`/teach/quiz/${lv.id}/question-bank/`, 0.7],
      ...practiceTests(lv.id).map((t) => [`/teach/quiz/${lv.id}/${t.slug}/`, 0.6]),
      ...decks(lv.id).map((d) => [`/teach/quiz/${lv.id}/${d.slug}/`, 0.6]),
    ]),
  ],
  fields: () => publicFields().filter((f) => fieldPage(f.key).index).map((f) => [`/field/${f.key}/`, 0.6, [fieldImagePath(f.key)]]),
  // World finance: currencies, major currency pairs and crypto guides.
  finance: () => [
    ['/finance/', 0.8], ['/currencies/', 0.8], ['/currencies/compare/', 0.6], ['/crypto/', 0.8],
    ...getCurrencies().map((c) => [`/currencies/${c.slug}/`, c.per_usd ? 0.7 : 0.5]),
    ...pairPaths().map((p) => [`/currencies/convert/${p}/`, 0.6]),
    ...getCoins().map((c) => [`/crypto/${c.slug}/`, 0.7]),
  ],
  // Airports by country (OurAirports): the hub and one page per place.
  airports: () => [['/airports/', 0.8], ...airportPlaces().filter((p) => airportsIndexable(p.entity.id)).map((p) => [`/airports/${p.entity.id}/`, p.entity.kind === 'sovereign' ? 0.7 : 0.5, airportImage(p.entity.id) ? [airportImage(p.entity.id).path] : []])],
  // Crops and food trade (USDA PSD): the hub and one page per crop or meat.
  food: () => [['/food/', 0.8, [FOOD_HUB_IMAGE, '/media/cards/food.jpg']], ...COMMODITIES.map((c) => [`/food/${cropSlug(c.id)}/`, 0.7, [cropImagePath(c.id)]])],
  // World clock: hub, UTC, meeting planner, one page per country or territory and per city.
  time: () => [
    ['/time/', 0.8, [TIME_MAP_PATH, '/media/cards/world-clock.jpg']], ['/time/utc/', 0.8, [TIME_MAP_PATH, '/media/cards/utc-time.jpg']], ['/time/meeting-planner/', 0.8, [PLANNER_IMAGE_PATH, '/media/cards/meeting-planner.jpg']],
    ...timePlaces().map((p) => [`/time/${p.id}/`, p.e.kind === 'sovereign' ? 0.7 : 0.5, mapOf(p.id)]),
    ...TIME_CITIES.map((c) => [`/time/${c.slug}/`, 0.7, mapOf(c.country)]),
  ],
  // Country vs country: the hub and each curated pair.
  compare: () => [['/compare/', 0.7], ...getPairs().filter(versusIndexable).map((p) => [`/compare/${p.slug}/`, 0.6, [`/media/cards/compare/${p.slug}.jpg`, ...[pairChart(p.slug) ?? trendChart(p.slug)].filter(Boolean).map((c) => c.path), ...mapOf(p.a.id), ...mapOf(p.b.id)]])],
  ...Object.fromEntries(translatedLangs().map((l) => [l, translated(l)])),
};

export const allPaths = () => Object.values(SITEMAPS).flatMap((fn) => fn().map(([p]) => p));
