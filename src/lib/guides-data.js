// Data for the reference guides (country codes, capitals, countries by continent,
// GDP explained, why population figures differ, citing the CIA World Factbook).
// Everything here is read from cited observations or entities.json, so the guide
// pages always match the country pages and the API.
import { getEntities, getEntity, currentValue, observationsOf, getSources, getLicenses, rankOf, ranking, SITE } from './data.js';
import { placeName, capitalName } from '../i18n/names.js';
import { LIST_PATHS, LIST_ORDER } from './list-guide-paths.js';

export const GUIDE_PATHS = {
  cite: '/how-to-cite-country-data/',
  ai: '/country-facts-api-for-ai/',
  factbook: '/how-to-cite-cia-world-factbook/',
  fixlinks: '/fix-cia-world-factbook-links/',
  errors: '/cia-world-factbook-errors/',
  codes: '/country-codes/',
  capitals: '/capital-cities/',
  continents: '/countries-by-continent/',
  gdp: '/gdp-explained/',
  population: '/why-population-figures-differ/',
  hub: '/guides/',
  // Answer pages for common searches (src/lib/list-guides.js).
  ...LIST_PATHS,
};
// Order on the hub page.
// When the text or tool on /fix-cia-world-factbook-links/ last changed.
export const FIXLINKS_MODIFIED = '2026-12-30';
export const GUIDE_ORDER = ['cite', 'factbook', 'fixlinks', 'errors', 'codes', 'capitals', 'continents', 'gdp', 'population', 'ai', ...LIST_ORDER];

const nm = (e, lang) => (lang === 'en' ? e.name : placeName(e, lang));
const collate = (lang) => new Intl.Collator(lang === 'zh' ? 'zh-CN' : lang).compare;
const sortByName = (rows, lang) => rows.sort((a, b) => collate(lang)(a.name, b.name));
export const sourceOf = (obs) => {
  const s = getSources().get(obs.source_id);
  return { publisher: s?.publisher ?? obs.source_id, dataset: s?.dataset ?? '', short: obs.source_id === 'cia-factbook-final' ? 'CIA World Factbook' : s?.short_name ?? s?.publisher ?? obs.source_id, url: obs.url ?? s?.url, license: getLicenses().get(obs.license_id) };
};

// ---- Country codes ----
// Places with at least one code. ISO 3166-1 alpha-2/alpha-3/numeric, UN M49 and the
// CIA's GEC code (the Factbook's continuation of FIPS 10-4) as stored in entities.json.
export function codeRows(lang = 'en') {
  const rows = getEntities().filter((e) => e.iso2 || e.gec).filter((e) => !['world', 'ocean'].includes(e.kind))
    .map((e) => ({ e, name: nm(e, lang), iso2: e.iso2 ?? '', iso3: e.iso3 ?? '', num: e.iso_num ? String(e.iso_num).padStart(3, '0') : '', m49: e.m49 ? String(e.m49).padStart(3, '0') : '', gec: e.gec ?? '' }));
  return sortByName(rows, lang);
}
export function codeStats() {
  const rows = codeRows();
  return {
    places: rows.length,
    iso: rows.filter((r) => r.iso2).length,
    gecDiffers: rows.filter((r) => r.iso2 && r.gec && r.iso2 !== r.gec).length,
    noIso: rows.filter((r) => !r.iso2).map((r) => r.e),
    examples: ['united-kingdom', 'germany', 'switzerland', 'south-africa', 'japan'].map(getEntity).filter(Boolean),
  };
}
export const CSV_COLUMNS = ['id', 'name', 'iso2', 'iso3', 'iso_numeric', 'un_m49', 'gec', 'kind'];
export function codesCsv() {
  const q = (s) => (/[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
  return [CSV_COLUMNS.join(','), ...codeRows().map((r) => [r.e.id, r.e.name, r.iso2, r.iso3, r.num, r.m49, r.gec, r.e.kind].map(q).join(','))].join('\n') + '\n';
}

// ---- Capitals ----
// The capital as the Factbook's final edition names it (government.capital), with
// coordinates and the IANA time zone. Several countries name more than one capital.
const capItem = (obs, label) => obs?.value?.items?.find((i) => i.label === label)?.text?.replace(/<[^>]+>/g, '') ?? null;
// More than one capital: two or more named places before any "note -".
const isMulti = (full) => { const main = full.split(/;?\s*note\s*[-–]/)[0]; return !/^no official/i.test(main) && (/;/.test(main) || /\),\s*\p{Lu}/u.test(main)); };
export function capitalRows(lang = 'en', { sovereignOnly = false } = {}) {
  const rows = getEntities().filter((e) => e.capital && (!sovereignOnly || e.kind === 'sovereign')).map((e) => {
    const obs = currentValue(e.id, 'government.capital');
    const full = capItem(obs, 'name') ?? e.capital;
    const tz = currentValue(e.id, 'travel.capital_time_zone');
    return {
      e, name: nm(e, lang), capital: capitalName(e, lang), full, obs,
      coords: capItem(obs, 'geographic coordinates'),
      tz: tz?.value?.text ?? null, tzObs: tz,
      multi: e.kind === 'sovereign' && isMulti(full),
    };
  });
  return sortByName(rows, lang);
}

// ---- Continents ----
// The Factbook groups places into regions; each region belongs to one continent here.
// Countries that span two continents (Russia, Turkey, Egypt, Kazakhstan ...) are listed
// once, where the Factbook places them.
export const CONTINENTS = [
  { id: 'africa', regions: ['Africa'] },
  { id: 'asia', regions: ['East and Southeast Asia', 'South Asia', 'Central Asia', 'Middle East'] },
  { id: 'europe', regions: ['Europe'] },
  { id: 'north-america', regions: ['North America', 'Central America and the Caribbean'] },
  { id: 'south-america', regions: ['South America'] },
  { id: 'oceania', regions: ['Australia and Oceania'] },
  { id: 'antarctica', regions: ['Antarctica'] },
];
export const TRANSCONTINENTAL = ['russia', 'turkey', 'egypt', 'kazakhstan', 'azerbaijan', 'georgia', 'cyprus', 'armenia'];
export function continentGroups(lang = 'en') {
  const all = getEntities();
  return CONTINENTS.map((c) => {
    const inC = all.filter((e) => c.regions.includes(e.region));
    const row = (e) => {
      const pop = currentValue(e.id, 'people.population');
      return { e, name: nm(e, lang), capital: capitalName(e, lang), region: e.region, pop };
    };
    return {
      ...c,
      sovereign: sortByName(inC.filter((e) => e.kind === 'sovereign').map(row), lang),
      other: sortByName(inC.filter((e) => e.kind !== 'sovereign').map(row), lang),
    };
  });
}
export const sovereignCount = () => getEntities().filter((e) => e.kind === 'sovereign').length;

// ---- GDP ----
export const GDP_KEYS = ['economy.gdp_nominal', 'economy.gdp_ppp', 'economy.gdp_per_capita_nominal', 'economy.gdp_per_capita_ppp'];
export const GDP_EXAMPLES = ['united-states', 'china', 'india', 'japan', 'germany', 'nigeria', 'luxembourg'];
export function gdpRows() {
  return GDP_EXAMPLES.map(getEntity).filter(Boolean).map((e) => ({
    e, cells: GDP_KEYS.map((k) => { const obs = currentValue(e.id, k); return { k, obs, rank: obs ? rankOf(e.id, k) : null }; }),
  }));
}
export const topOf = (key) => ranking(key)[0];

// ---- Population figures from different sources ----
// The ten most populous countries, each with every 2025 population figure we hold.
export function populationCompare(n = 10, year = '2025') {
  return ranking('people.population').slice(0, n).map(({ entity: e, obs: cur }) => {
    const rows = observationsOf(e.id, 'people.population').filter((o) => String(o.period) === year && o.value_num && o.method !== 'forecast');
    const by = new Map(rows.map((o) => [o.source_id, o]));
    const vals = [...by.values()];
    const hi = Math.max(...vals.map((o) => o.value_num)), lo = Math.min(...vals.map((o) => o.value_num));
    return { e, cur, rows: [...by.values()].sort((a, b) => b.value_num - a.value_num), gap: hi - lo, gapPct: lo ? ((hi - lo) / lo) * 100 : 0 };
  });
}

// ---- CIA World Factbook citation examples ----
export const FACTBOOK_ARCHIVE = 'https://web.archive.org/web/2026/https://www.cia.gov/the-world-factbook/';
export const FACTBOOK_MIRROR = 'https://github.com/factbook/factbook.json';
export const factbookSource = () => getSources().get('cia-factbook-final');
export const pageUrlOf = (id) => `${SITE}/country/${id}/`;
