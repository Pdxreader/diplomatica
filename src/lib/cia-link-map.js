// Lookup tables for the dead-link resolver (src/lib/cia-links.js), built from our own
// data at build time and served at /v1/cia-factbook-links.json. The browser page, the
// Pages Functions and the MCP server all read this one file.
import fs from 'node:fs';
import path from 'node:path';
import { getEntities, getFields, publicFields, isSecurityKey, factAnchor, SECURITY_CATEGORIES, SITE } from './data.js';

const ROOT = process.cwd();
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = (s) => slugify(s).replace(/-/g, ' ');

// CIA slugs (2021-2026 site) and old names that the word match in cia-links.js can't
// find on its own. Checked against the place list in tests/cia-links.test.mjs.
export const PLACE_ALIASES = {
  'micronesia-federated-states-of': 'micronesia', 'turkey-turkiye': 'turkey', 'holy-see-vatican-city': 'holy-see',
  'falkland-islands-islas-malvinas': 'falkland-islands', 'congo-republic-of-the': 'republic-of-the-congo',
  'congo-democratic-republic-of-the': 'democratic-republic-of-the-congo', 'korea-south': 'south-korea', 'korea-north': 'north-korea',
  'bahamas-the': 'the-bahamas', 'gambia-the': 'the-gambia', 'macedonia': 'north-macedonia', 'swaziland': 'eswatini',
  'czech-republic': 'czechia', 'cape-verde': 'cabo-verde', 'east-timor': 'timor-leste', 'ivory-coast': 'cote-divoire',
  'myanmar': 'burma', 'vatican-city': 'holy-see', 'virgin-islands-us': 'virgin-islands', 'us-virgin-islands': 'virgin-islands',
  'pitcairn-islands': 'pitcairn-islands', 'saint-helena': 'saint-helena-ascension-and-tristan-da-cunha',
  'west-bank-and-gaza': 'west-bank', 'macao': 'macau', 'turkiye': 'turkey', 'russian-federation': 'russia', 'naoero': 'nauru',
};

// Section ids on the 2021-2026 country pages, and ours.
const SECTIONS = {
  introduction: 'intro', geography: 'geography', 'people-and-society': 'people', environment: 'environment', government: 'government',
  economy: 'economy', energy: 'energy', communications: 'communications', transportation: 'transportation',
  'military-and-security': 'military', space: 'space', terrorism: 'terrorism', 'transnational-issues': 'transnational',
};

// Old field names that the final edition renamed.
const RENAMED = {
  'GDP (purchasing power parity)': 'economy.gdp_ppp', 'GDP - per capita (PPP)': 'economy.gdp_per_capita_ppp', 'GDP - real growth rate': 'economy.gdp_growth_real',
  'Elevation extremes': 'geography.elevation', 'Environment - international agreements': 'environment.intl_agreements',
  'Political parties and leaders': 'government.political_parties', 'Economy - overview': 'economy.economic_overview',
  'Distribution of family income - Gini index': 'economy.gini_index', 'Maternal mortality rate': 'people.maternal_mortality',
  'Health expenditures': 'people.health_expenditure', 'Physicians density': 'people.physician_density',
  'Unemployment, youth ages 15-24': 'economy.youth_unemployment_rate', 'Military branches': 'military.forces',
  'Freshwater withdrawal (domestic/industrial/agricultural)': 'environment.total_water_withdrawal',
  'Agriculture - products': 'economy.agricultural_products', 'Environment - current issues': 'environment.environmental_issues',
  'Ports and terminals': 'transportation.ports', 'Carbon dioxide emissions from consumption of energy': 'environment.co2_emissions',
};

let cached;
export function ciaLinkMap() {
  if (cached) return cached;
  const entities = getEntities();
  const all = getFields().filter((f) => f.tier !== 'premium');
  const pub = new Set(publicFields().map((f) => f.key));
  const fields = {};
  for (const f of all) {
    const flags = `${pub.has(f.key) ? 'f' : ''}${f.rankable ? 'r' : ''}${f.rankable && !isSecurityKey(f.key) ? 't' : ''}${isSecurityKey(f.key) ? 's' : ''}`;
    const anchor = factAnchor(f.key);
    fields[f.key] = anchor === f.key ? [f.label, flags] : [f.label, flags, anchor];
  }
  // A name can belong to two keys (an old and a new copy of a field); prefer the one
  // with more entries.
  const byName = new Map();
  for (const f of [...all].sort((a, b) => (a.count ?? 0) - (b.count ?? 0))) {
    for (const n of [f.factbook_name, f.label]) if (n) byName.set(norm(n), f.key);
  }
  for (const [name, key] of Object.entries(RENAMED)) if (fields[key]) byName.set(norm(name), key);
  const field_slugs = {};
  for (const [n, key] of byName) field_slugs[n.replace(/ /g, '-')] = key;

  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cia-factbook-links.json'), 'utf8'));
  const field_numbers = {}, field_names = {};
  for (const [n, name] of Object.entries(src.field_numbers)) {
    const key = byName.get(norm(name));
    if (key) field_numbers[n] = key; else field_names[n] = name;
    // The 2018-2020 names were also the slugs of the first redesigned pages.
    if (key && !field_slugs[slugify(name)]) field_slugs[slugify(name)] = key;
  }
  const places = Object.fromEntries(entities.map((e) => [e.id, e.name]));
  cached = {
    about: `Lookup tables that turn old CIA World Factbook links into Diplomatica pages. Resolver code: ${SITE}/fix-cia-world-factbook-links/ (or GET ${SITE}/v1/cia-link?url=...).`,
    license: 'CC BY 4.0 (Diplomatica). Field numbers and codes are from the CIA World Factbook, public domain.',
    places,
    gec: Object.fromEntries(entities.filter((e) => e.gec).map((e) => [e.gec.toLowerCase(), e.id])),
    aliases: Object.fromEntries(Object.entries(PLACE_ALIASES).filter(([, id]) => places[id])),
    fields, field_slugs, field_numbers, field_names,
    sections: SECTIONS,
    security_sections: [...SECURITY_CATEGORIES],
  };
  return cached;
}

// How many old links of each kind the tables cover, for the page and its image.
export function ciaLinkStats() {
  const M = ciaLinkMap();
  return {
    places: Object.keys(M.gec).length,
    fieldNumbers: Object.keys(M.field_numbers).length,
    fieldNumbersAll: Object.keys(M.field_numbers).length + Object.keys(M.field_names).length,
    fieldSlugs: new Set(Object.values(M.field_slugs)).size,
  };
}
