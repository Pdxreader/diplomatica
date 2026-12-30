// Languages the site is translated into, beside English (the default at /).
// Each language lives under its own folder (/es/, /ja/ ...), with hreflang links
// between versions. Nothing redirects by IP or browser language: visitors choose,
// and a small banner offers the translated page when the browser asks for it.
//
// Translated pages: home, countries list, every country page, the rankings index,
// each public (non-security) ranking, the World Finance section, Airports and the two guides
// (how to cite country data, country facts API for AI assistants) and the curated
// country vs country pages, and the world clock (most of it). Everything else links to the English page.

import { TIME_TRANSLATED_RE } from '../lib/time-paths.js';

export const DEFAULT_LANG = 'en';

export const LOCALES = [
  { code: 'es', hreflang: 'es', intl: 'es', name: 'Español', english: 'Spanish', og: 'es_ES' },
  { code: 'zh', hreflang: 'zh-Hans', intl: 'zh-CN', name: '简体中文', english: 'Chinese (Simplified)', og: 'zh_CN' },
  { code: 'ja', hreflang: 'ja', intl: 'ja', name: '日本語', english: 'Japanese', og: 'ja_JP' },
  { code: 'ko', hreflang: 'ko', intl: 'ko', name: '한국어', english: 'Korean', og: 'ko_KR' },
  { code: 'ar', hreflang: 'ar', intl: 'ar', name: 'العربية', english: 'Arabic', og: 'ar_AR', dir: 'rtl' },
  { code: 'fr', hreflang: 'fr', intl: 'fr', name: 'Français', english: 'French', og: 'fr_FR' },
  { code: 'pt', hreflang: 'pt', intl: 'pt-BR', name: 'Português', english: 'Portuguese', og: 'pt_BR' },
  { code: 'de', hreflang: 'de', intl: 'de', name: 'Deutsch', english: 'German', og: 'de_DE' },
];
export const ENGLISH = { code: 'en', hreflang: 'en', intl: 'en-US', name: 'English', english: 'English', og: 'en_US' };
export const LANG_CODES = LOCALES.map((l) => l.code);
export const localeOf = (code) => LOCALES.find((l) => l.code === code) ?? ENGLISH;
export const dirOf = (code) => localeOf(code).dir ?? 'ltr';

// The language a path is in, and the same path without its language folder.
export function splitLang(pathname) {
  const m = pathname.match(/^\/([a-z]{2})(\/.*)$/);
  return m && LANG_CODES.includes(m[1]) ? { lang: m[1], path: m[2] } : { lang: 'en', path: pathname };
}

// English paths that have translated versions. Ranking keys are checked against
// the list of translated rankings (public, non-security fields), passed in by callers
// that know the data, so this file stays free of build-time imports for the browser.
const TRANSLATED = [/^\/$/, /^\/countries\/$/, /^\/country\/[a-z0-9-]+\/$/, /^\/rank\/$/, /^\/rank\/[a-z_]+\.[a-z0-9_]+\/$/,
  // World Finance: hub, currencies, pairs, compare, crypto guides.
  /^\/finance\/$/, /^\/currencies\/$/, /^\/currencies\/[a-z]{3}\/$/, /^\/currencies\/compare\/$/, /^\/currencies\/convert\/[a-z]{3}-to-[a-z]{3}\/$/, /^\/crypto\/$/, /^\/crypto\/[a-z0-9-]+\/$/,
  // Airports: hub and one page per country or territory.
  /^\/airports\/$/, /^\/airports\/[a-z0-9-]+\/$/,
  // Guides: how to cite country data, and the country facts API for AI assistants.
  /^\/how-to-cite-country-data\/$/, /^\/country-facts-api-for-ai\/$/,
  /^\/(guides|how-to-cite-cia-world-factbook|fix-cia-world-factbook-links|cia-world-factbook-errors|country-codes|capital-cities|countries-by-continent|gdp-explained|why-population-figures-differ)\/$/,
  // List guides (src/lib/list-guide-paths.js).
  /^\/(largest-economies-in-the-world|richest-countries-in-the-world|most-populous-countries|largest-countries-by-area|smallest-countries-in-the-world|landlocked-countries|countries-with-the-most-time-zones|life-expectancy-by-country|easter-holidays-by-country|countries-with-the-most-public-holidays|countries-with-the-longest-coastline|extreme-poverty-by-country|daylight-saving-time-by-country)\/$/,
  // Data freshness and coverage.
  /^\/freshness\/$/,
  // Travel advisories compared, and the business-day API docs.
  /^\/travel-advisories\/$/, /^\/travel-advisories\/alerts\/$/, /^\/business-day-api\/$/, /^\/pricing\/$/,
  // Country vs country: hub and the curated pairs (src/lib/versus.js).
  /^\/compare\/$/, /^\/compare\/[a-z0-9-]+-vs-[a-z0-9-]+\/$/,
  // World Monitor (what changed in the data; the Security Monitor stays English).
  /^\/world-monitor\/$/,
  // Embeddable widgets (country card, ranking chart).
  /^\/widgets\/$/,
  // Brand guide and press kit.
  /^\/brand\/$/,
  // Planned bulk data license (prices are placeholders; not on sale).
  /^\/bulk-data-license\/$/,
  // Press and monthly updates.
  /^\/press\/$/,
  // World clock: hub, UTC, meeting planner, and the time pages in src/lib/time-paths.js.
  TIME_TRANSLATED_RE];
export const isTranslatable = (path, rankKeys) => {
  if (!TRANSLATED.some((r) => r.test(path))) return false;
  const k = path.match(/^\/rank\/([^/]+)\/$/)?.[1];
  return !k || !rankKeys || rankKeys.has(k);
};
export const langPath = (lang, path) => (lang === 'en' ? path : `/${lang}${path}`);
