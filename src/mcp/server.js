// Diplomatica Factbook MCP server (Model Context Protocol, Streamable HTTP, stateless).
// Read-only tools over the static JSON API in /v1/. Every fact returned carries its
// source, license, period and a citation string, so agents can name where it came from.
//
// Runs as a Cloudflare Pages Function (functions/mcp.js). `loadJson(path)` reads a
// file of the built site, e.g. loadJson('/v1/entities.json'); tests pass one that reads dist/.

import { mergeSubdivision, findSubdivision, splitPlace, regionList, isNationalRegion, placeCode } from '../lib/subdivisions.js';
import { resolveCiaLink } from '../lib/cia-links.js';
import { PLACE_ALIASES, AMBIGUOUS_NAMES } from '../lib/place-aliases.js';
import { linkResult } from '../api/cia-link.js';
import { PageError } from '../api/cia-page-check.js';
import { makeCalendar, dayInfo, addWorkingDays, countWorkingDays, statusesBetween, parseDate, CalendarError } from '../lib/workdays.js';

export const SERVER_INFO = { name: 'diplomatica-factbook', title: 'Diplomatica Factbook', version: '1.8.0', websiteUrl: 'https://diplomatica.io', icons: [{ src: 'https://diplomatica.io/icon-512.png', mimeType: 'image/png', sizes: ['512x512'] }, { src: 'https://diplomatica.io/favicon.svg', mimeType: 'image/svg+xml', sizes: ['any'] }] };
export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SITE = 'https://diplomatica.io';
// Governments with travel advice, in the order the tools name them.
const ISSUERS = ['us', 'uk', 'ca', 'jp', 'nl', 'nz', 'fr', 'tw'];
const EVENT_TYPES = ['leader', 'advisory', 'sanctions', 'source', 'update'];
const CROPS = ['wheat', 'corn', 'rice', 'barley', 'sorghum', 'soybeans', 'rapeseed', 'palm_oil', 'sugar', 'coffee', 'cotton', 'beef', 'pork', 'chicken'];
const MEASURES = ['production', 'consumption', 'imports', 'exports'];

const INSTRUCTIONS = `Diplomatica Factbook: cited facts about 261 countries, territories and oceans, the open successor to the CIA World Factbook (discontinued February 2026).
Start with search_countries to get a country id, then get_country or get_facts. Use list_fields to find field keys (format category.field_name, e.g. people.population, economy.gdp_nominal). recent_changes lists what changed lately (new leaders, travel advisories, data refreshes).
For dates: is_working_day, add_working_days and count_working_days use business-day calendars that include observed holidays and make-up working days (China's 调休); pass region (or a code like "US-CA", "DE-BY", "CA-QC") for a state or province's own holidays, in 650+ regions of 38 countries. Each answer says whether the year is predicted or confirmed by an official notice. get_travel_advisories compares US, UK, Canadian, Japanese, Dutch, New Zealand, French and Taiwanese advice on one 1-4 scale; get_advisory_history lists past levels; get_advisory_alerts lists recent changes (raised, lowered, regional, reissued) with links to free RSS alert feeds. get_food_trade gives crop and meat production, use, imports and exports (USDA) by country or as a world ranking. get_local_time gives the local time, UTC offset, daylight saving and holiday status in any country, big city or IANA zone, now or at a given instant. resolve_cia_factbook_link turns a dead cia.gov World Factbook link into the matching Diplomatica page and an archived copy; check_page_for_cia_links opens a public web page (a library guide, reading list or article) and does the same for every Factbook link on it.
Lists that take a limit say how many rows exist (total) and whether any were left out (truncated).
When you use a fact, quote its period (most values are estimates for a given year), or its as_of date when it has none, and cite it with its "cite" string or link its "url".`;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const TOOLS = [
  {
    name: 'search_countries',
    title: 'Search countries',
    description: 'Find countries, territories and oceans by name (in English, Spanish, Chinese, Japanese, Korean, Arabic, French, Portuguese or German), ISO code or region. Returns ids to use with the other tools, plus capital and population.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Name, ISO 2 or 3 letter code, or region, e.g. "japan", "DE", "South Asia". Leave empty to list all.' }, limit: { type: 'integer', minimum: 1, maximum: 261, default: 10, description: 'Most places to return (1-261, default 10).' } } },
    annotations: { title: 'Search countries', ...READ_ONLY },
  },
  {
    name: 'get_country',
    title: 'Get a country profile',
    description: 'Facts about one country, grouped by category. Without "categories" it returns a short profile of key facts; pass categories (intro, geography, people, environment, government, economy, energy, communications, transportation, military, conflict, sanctions, space, terrorism, transnational, governance, agriculture, travel, derived) for everything in them.',
    inputSchema: { type: 'object', required: ['country'], properties: { country: { type: 'string', description: 'Country id, name or ISO code, e.g. "japan", "Japan", "JPN".' }, categories: { type: 'array', items: { type: 'string' }, description: 'Categories to return in full.' } } },
    annotations: { title: 'Get a country profile', ...READ_ONLY },
  },
  {
    name: 'get_facts',
    title: 'Get specific facts',
    description: 'One or more facts (by field key) for one or more countries, each with value, period, source, license and citation. Use it to compare countries.',
    inputSchema: { type: 'object', required: ['countries', 'fields'], properties: { countries: { type: 'array', items: { type: 'string' }, maxItems: 20, description: 'Up to 20 country ids, names or ISO codes, e.g. ["japan", "DE"].' }, fields: { type: 'array', items: { type: 'string' }, maxItems: 20, description: 'Field keys from list_fields, e.g. ["people.population", "government.capital"].' } } },
    annotations: { title: 'Get specific facts', ...READ_ONLY },
  },
  {
    name: 'rank_countries',
    title: 'Rank countries',
    description: 'Rank sovereign states by a numeric field (highest first, or lowest first with order "asc"). Use list_fields with rankable_only to find fields.',
    inputSchema: { type: 'object', required: ['field'], properties: { field: { type: 'string', description: 'Field key, e.g. "people.population".' }, order: { type: 'string', enum: ['desc', 'asc'], default: 'desc', description: '"desc" for highest first (default), "asc" for lowest first.' }, limit: { type: 'integer', minimum: 1, maximum: 200, default: 10, description: 'How many countries to return (1-200, default 10).' } } },
    annotations: { title: 'Rank countries', ...READ_ONLY },
  },
  {
    name: 'list_fields',
    title: 'List fields',
    description: 'The field catalog: keys, labels, units and categories. Filter by category, by words in the label, or to rankable (numeric) fields.',
    inputSchema: { type: 'object', properties: { category: { type: 'string', description: 'Only fields in this category, e.g. "economy" or "people".' }, query: { type: 'string', description: 'Words to match in the label or key, e.g. "gdp".' }, rankable_only: { type: 'boolean', default: false, description: 'true to return only numeric fields that rank_countries can use.' } } },
    annotations: { title: 'List fields', ...READ_ONLY },
  },
  {
    name: 'recent_changes',
    title: 'Recent changes (World Monitor)',
    description: 'What changed recently in the country data, newest first: changes of head of state or government, US and UK travel advisory changes, sanctions updates, new sources and data refreshes. Each event lists the changes behind it with both values, periods, sources and licenses. Filter by country or event type.',
    inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Only events for this country (id, name or ISO code). Data refreshes that include it count.' }, type: { type: 'string', enum: EVENT_TYPES, description: 'Only this kind of event.' }, limit: { type: 'integer', minimum: 1, maximum: 50, default: 10, description: 'Most events to return (1-50, default 10).' } } },
    annotations: { title: 'Recent changes', ...READ_ONLY },
  },
  {
    name: 'is_working_day',
    title: 'Is it a working day?',
    description: 'Whether a date is a working day in a country or one of its states or provinces, and why (weekend, public holiday, observed substitute day, swapped day off, or make-up working day on a weekend, as with China\'s 调休). Says whether the year is predicted from rules or confirmed by an official notice, with the source.',
    inputSchema: { type: 'object', required: ['country', 'date'], properties: { country: { type: 'string', description: 'Country id, name or ISO code, e.g. "china", "CN", or a state or province as an ISO 3166-2 code, e.g. "US-CA".' }, date: { type: 'string', description: 'Date as YYYY-MM-DD, e.g. "2027-01-31".' }, region: { type: 'string', description: 'Optional state, province or region: code ("CA"), ISO 3166-2 code ("US-CA") or name ("California", "Bayern"). get_holiday_calendar lists the regions of a country.' } } },
    annotations: { title: 'Is it a working day?', ...READ_ONLY },
  },
  {
    name: 'add_working_days',
    title: 'Add working days',
    description: 'The date that is N working days after (or, with negative N, before) a start date in a country, skipping weekends and public holidays and counting make-up working days. The start date is not counted.',
    inputSchema: { type: 'object', required: ['country', 'date', 'days'], properties: { country: { type: 'string', description: 'Country id, name or ISO code.' }, date: { type: 'string', description: 'Start date, YYYY-MM-DD.' }, days: { type: 'integer', minimum: -2500, maximum: 2500, description: 'Working days to add (negative to go back).' }, region: { type: 'string', description: 'Optional state, province or region: code ("CA"), ISO 3166-2 code ("US-CA") or name ("California", "Bayern"). get_holiday_calendar lists the regions of a country.' } } },
    annotations: { title: 'Add working days', ...READ_ONLY },
  },
  {
    name: 'count_working_days',
    title: 'Count working days',
    description: 'How many working days fall between two dates (both included) in a country, with the holidays and make-up working days in the range.',
    inputSchema: { type: 'object', required: ['country', 'start', 'end'], properties: { country: { type: 'string', description: 'Country id, name or ISO code.' }, start: { type: 'string', description: 'First date, YYYY-MM-DD.' }, end: { type: 'string', description: 'Last date, YYYY-MM-DD.' }, region: { type: 'string', description: 'Optional state, province or region: code ("CA"), ISO 3166-2 code ("US-CA") or name ("California", "Bayern"). get_holiday_calendar lists the regions of a country.' } } },
    annotations: { title: 'Count working days', ...READ_ONLY },
  },
  {
    name: 'get_holiday_calendar',
    title: 'Get a holiday calendar',
    description: 'A country\'s (or a state\'s or province\'s) business-day calendar for one year: public holidays, observed and swapped days off, make-up working days, the weekend, the working-day count, and whether the year is predicted or confirmed by an official notice. For a country with regional calendars, also lists its regions and the holidays that only some regions keep.',
    inputSchema: { type: 'object', required: ['country'], properties: { country: { type: 'string', description: 'Country id, name or ISO code.' }, year: { type: 'integer', description: 'Year, e.g. 2027. Defaults to the current year.' }, region: { type: 'string', description: 'Optional state, province or region: code ("CA"), ISO 3166-2 code ("US-CA") or name ("California", "Bayern"). get_holiday_calendar lists the regions of a country.' } } },
    annotations: { title: 'Get a holiday calendar', ...READ_ONLY },
  },
  {
    name: 'get_travel_advisories',
    title: 'Get travel advisories',
    description: 'Current travel advice for a country from the US, UK, Canadian, Japanese, Dutch, New Zealand, French and Taiwanese governments, each on its own scale and on one shared 1-4 scale (1 normal precautions to 4 do not travel), with the median level and links to the full advice. Without a country, lists places at or above min_level.',
    inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Country id, name or ISO code. Leave empty to list places.' }, min_level: { type: 'integer', minimum: 1, maximum: 4, default: 4, description: 'When listing, only places whose median level is at least this (default 4).' } } },
    annotations: { title: 'Get travel advisories', ...READ_ONLY },
  },
  {
    name: 'get_advisory_history',
    title: 'Get travel advisory history',
    description: 'Past travel advisory levels for a country (history starts 8 December 2026), with each change of level by each government.',
    inputSchema: { type: 'object', required: ['country'], properties: { country: { type: 'string', description: 'Country id, name or ISO code.' }, issuer: { type: 'string', enum: ISSUERS, description: 'Only this government.' }, since: { type: 'string', description: 'Only entries on or after this date, YYYY-MM-DD.' } } },
    annotations: { title: 'Get travel advisory history', ...READ_ONLY },
  },
  {
    name: 'get_advisory_alerts',
    title: 'Get travel advisory alerts',
    description: 'Recent changes to government travel advice (US, UK, Canada, Japan, Netherlands, New Zealand, France, Taiwan), newest first: a level raised or lowered, parts of a country given a different level, or advice reissued with a new date. Each alert has both levels, the government\'s own wording, dates and a link to the full advice, plus the address of a free RSS feed for the country.',
    inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Country id, name or ISO code. Leave empty for every country.' }, since: { type: 'string', description: 'Only alerts found on or after this date, YYYY-MM-DD.' }, levels_only: { type: 'boolean', default: false, description: 'Only level changes (raised, lowered, regional), not reissued advice.' }, issuer: { type: 'string', enum: ISSUERS, description: 'Only this government.' }, limit: { type: 'integer', minimum: 1, maximum: 100, default: 20, description: 'How many alerts (1-100, default 20).' } } },
    annotations: { title: 'Get travel advisory alerts', ...READ_ONLY },
  },
  {
    name: 'get_food_trade',
    title: 'Get crops and food trade',
    description: 'How much of major crops and meats (wheat, corn, rice, barley, sorghum, soybeans, rapeseed, palm oil, sugar, coffee, cotton, beef, pork, chicken) countries produce, use at home, import and export, in tonnes, with world rank and share of the world total, from the USDA Foreign Agricultural Service PSD database (CC BY 4.0). Give a crop for its ranking, a country for its crops, or both. The European Union is reported as one place for most crops.',
    inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Country id, name or ISO code, e.g. "egypt", "BRA".' }, crop: { type: 'string', enum: CROPS, description: 'Crop or meat.' }, measure: { type: 'string', enum: MEASURES, default: 'production', description: 'For a crop ranking: which measure to rank by (default production).' }, limit: { type: 'integer', minimum: 1, maximum: 200, default: 10, description: 'For a crop ranking: how many places (1-200, default 10).' } } },
    annotations: { title: 'Get crops and food trade', ...READ_ONLY },
  },
  {
    name: 'get_local_time',
    title: 'Get local time',
    description: 'The current local time (or the local time at a given instant) in a country, territory, big city or IANA time zone, with its UTC offset, whether daylight saving time is in effect, the country\'s other time zones, whether that local date is a weekend or public holiday, and the next public holiday. Use it to convert a time between places by passing the same "at" for each.',
    inputSchema: { type: 'object', required: ['place'], properties: { place: { type: 'string', description: 'Country id, name or ISO code ("japan", "DE"), a capital or another city with its own page ("Tokyo", "new-york", "Sydney"), an IANA zone ("America/Chicago") or "UTC". Countries use their capital\'s zone.' }, at: { type: 'string', description: 'Instant to convert, ISO 8601 with an offset or Z, e.g. "2027-01-20T15:00:00Z". Defaults to now.' } } },
    annotations: { title: 'Get local time', ...READ_ONLY },
  },
  {
    name: 'resolve_cia_factbook_link',
    title: 'Fix a dead CIA World Factbook link',
    description: 'Turn an old CIA World Factbook link (any cia.gov or odci.gov Factbook URL from the 1990s to 2026, or an Internet Archive copy of one) into the matching Diplomatica page for the same country, field or ranking, with an Internet Archive link to the old page, the edition it pointed to and a citation.',
    inputSchema: { type: 'object', required: ['url'], properties: { url: { type: 'string', description: 'The old link, e.g. "https://www.cia.gov/library/publications/the-world-factbook/geos/fr.html" or "https://www.cia.gov/the-world-factbook/field/population/".' } } },
    annotations: { title: 'Fix a dead CIA World Factbook link', ...READ_ONLY },
  },
  {
    name: 'check_page_for_cia_links',
    title: 'Find dead CIA World Factbook links on a page',
    description: 'Open one public web page (for example a library guide, reading list, syllabus or article) and list every dead CIA World Factbook link on it, each with its link text, the matching Diplomatica page, an Internet Archive copy and a citation. Links that already go to an archived copy are counted separately. Reads the page\'s own HTML only: no sign-in pages, PDFs or links added by JavaScript.',
    inputSchema: { type: 'object', required: ['page_url'], properties: { page_url: { type: 'string', description: 'The address of the web page to check, e.g. "https://guides.example.edu/country-information". For a single cia.gov link use resolve_cia_factbook_link.' } } },
    annotations: { title: 'Find dead CIA World Factbook links on a page', ...READ_ONLY, openWorldHint: true },
  },
];

const KEY_FIELDS = ['intro.background', 'government.capital', 'government.country_name', 'government.government_type', 'government.executive_branch', 'people.population', 'geography.area', 'people.languages', 'people.religions', 'government.leaders', 'economy.gdp_nominal', 'economy.gdp_ppp', 'economy.gdp_per_capita_ppp', 'economy.gdp_growth_real', 'economy.exchange_rates', 'geography.location', 'geography.land_boundaries', 'derived.population_density'];

class ToolError extends Error {}

// Letters of every script count, so names in Japanese, Arabic or Korean match too.
const norm = (s) => String(s ?? '').toLowerCase().replace(/&/g, ' and ').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// How many rows to return: a whole number from 1 to max. Clients do not always keep to the
// schema, and slice(0, -1) would return nearly everything. Anything that is not a number gets the default.
function rowLimit(limit, max, fallback = 10) {
  const n = limit == null || limit === '' ? NaN : Math.trunc(Number(limit));
  return Number.isNaN(n) ? fallback : Math.min(max, Math.max(1, n));
}

// A value from a fixed list, in any case, or the fallback when none is given. Anything else is an
// error that names the choices: quietly using a default would answer a question nobody asked.
function choice(value, options, name, fallback) {
  if (value == null || value === '') return fallback;
  const v = String(value).trim().toLowerCase();
  if (!options.includes(v)) throw new ToolError(`${name} must be one of: ${options.join(', ')}.`);
  return v;
}

// An instant: ISO 8601 with an offset or Z. Without one the time could be anywhere, so it is refused.
const INSTANT_RE = /^(\d{4}-\d{2}-\d{2})[Tt ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?) ?(?:([Zz])|([+-]\d{2}):?(\d{2}))$/;
function parseInstant(at) {
  const m = String(at).trim().match(INSTANT_RE);
  const t = m && parseDate(m[1], 'at') && new Date(`${m[1]}T${m[2]}${m[3] ? 'Z' : `${m[4]}:${m[5]}`}`);
  if (!t || Number.isNaN(t.getTime())) throw new ToolError(`"${String(at).slice(0, 40)}" is not an ISO 8601 date and time with an offset or Z, e.g. 2027-01-20T15:00:00Z or 2027-01-20T10:00:00-05:00.`);
  return t;
}

// Minutes as "+05:30".
const offsetText = (min) => `${min < 0 ? '-' : '+'}${String(Math.floor(Math.abs(min) / 60)).padStart(2, '0')}:${String(Math.abs(min) % 60).padStart(2, '0')}`;
// A zone's UTC offset at one instant, in minutes.
function offsetMinutes(zone, when) {
  const t = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(when).find((x) => x.type === 'timeZoneName')?.value ?? 'GMT';
  const m = t.match(/GMT([+-])(\d\d):(\d\d)/);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

// The first rows of a list, with counts that say whether any were left out.
function firstRows(rows, limit, max, fallback = 10) {
  const n = rowLimit(limit, max, fallback);
  const cut = rows.length > n;
  return {
    results: rows.slice(0, n),
    counts: { total: rows.length, returned: Math.min(n, rows.length), truncated: cut, ...(cut ? { more: `Showing the first ${n} of ${rows.length}. ${n < max ? `Pass a higher limit (up to ${max}) for more.` : `${max} is the most one call returns.`}` } : {}) },
  };
}

// A list argument as an array. Clients often send one value, or a list written as text, instead.
function asList(value, name) {
  let v = value;
  if (typeof v === 'string' && v.trim().startsWith('[')) { try { v = JSON.parse(v); } catch { /* not JSON: treat it as a plain value */ } }
  if (v == null || v === '') return [];
  v = Array.isArray(v) ? v : [v];
  if (v.some((x) => typeof x !== 'string')) throw new ToolError(`"${name}" must be a list of text values, e.g. ${name === 'countries' ? '["japan", "DE"]' : name === 'fields' ? '["people.population"]' : '["economy"]'}.`);
  return v.map((x) => x.trim()).filter(Boolean);
}

// A fact in the compact shape agents need.
function slim(f, rank) {
  const out = { field: f.field, label: f.label, value: f.value };
  if (f.value_num != null) out.value_num = f.value_num;
  if (f.unit) out.unit = f.unit;
  if (f.period) out.period = f.period;
  // Text with no data year (a capital, a history) says which edition it stood in instead.
  else if (f.as_of) out.as_of = f.as_of;
  if (rank) out.rank = rank;
  out.source = f.source?.name ?? f.source?.id;
  out.license = f.license?.name ?? f.license?.id;
  out.cite = f.cite;
  out.url = f.url;
  return out;
}

// checkPage (optional) opens a web page for check_page_for_cia_links; hosts that can't do
// that safely leave it out. At most MAX_PAGE_CHECKS pages per request, batches included.
const MAX_PAGE_CHECKS = 2;
export function createServer(loadJson, { checkPage } = {}) {
  let pageChecks = 0;
  const cache = new Map();
  const get = (p) => { if (!cache.has(p)) cache.set(p, loadJson(p)); return cache.get(p); };
  const entities = async () => (await get('/v1/entities.json')).data;
  const fields = async () => (await get('/v1/fields.json')).data;

  async function findEntity(q) {
    const list = await entities();
    const n = norm(q);
    if (!n) throw new ToolError('Give a country id, name or ISO code. Use search_countries to find one.');
    const choices = (hits) => hits.slice(0, 8).map((e) => `${e.name} (${e.id})`).join(', ');
    // Names in other languages ("日本", "Alemania", "ألمانيا") match too.
    const local = (e) => [...Object.values(e.names ?? {}), e.former_name].filter(Boolean).map(norm);
    const byId = (id) => list.find((e) => e.id === id);
    const hit = list.find((e) => e.id === q || norm(e.id) === n || norm(e.name) === n || (e.iso3 && e.iso3.toLowerCase() === n) || (e.iso2 && e.iso2.toLowerCase() === n))
      ?? (Object.hasOwn(PLACE_ALIASES, n) ? byId(PLACE_ALIASES[n]) : undefined);
    if (hit) return hit;
    if (Object.hasOwn(AMBIGUOUS_NAMES, n)) throw new ToolError(`"${q}" could be more than one place: ${choices(AMBIGUOUS_NAMES[n].map(byId).filter(Boolean))}. Pass the id of the one you mean.`);
    const named = list.find((e) => local(e).includes(n));
    if (named) return named;
    // The start of a name counts when only one place fits: "Antigua" or "Czech", but not "United".
    // A few letters are not enough, since they are more likely a code or abbreviation we don't know.
    const starts = list.filter((e) => norm(e.name).startsWith(n.length < 5 ? `${n} ` : n));
    if (starts.length === 1) return starts[0];
    if (starts.length) throw new ToolError(`"${q}" could be more than one place: ${choices(starts)}. Pass the id of the one you mean.`);
    throw new ToolError(`No country matches "${q}". Use search_countries to find its id.`);
  }
  async function findField(q) {
    const list = await fields();
    const f = list.find((x) => x.key === q || (x.aliases ?? []).includes(q)) ?? list.find((x) => norm(x.label) === norm(q));
    if (!f) throw new ToolError(`No field "${q}". Use list_fields to find field keys.`);
    if (f.tier === 'premium') throw new ToolError(`Field "${q}" is not in the free API.`);
    return f;
  }
  // Looks up each name in a list. "japan, france" in one string counts as two, unless the
  // whole string is itself a name ("Saint Helena, Ascension, and Tristan da Cunha").
  async function findAll(list, find, max, name) {
    let names = list;
    if (names.length === 1 && names[0].includes(',')) {
      try { return [await find(names[0])]; } catch { names = names[0].split(',').map((x) => x.trim()).filter(Boolean); }
    }
    if (names.length > max) throw new ToolError(`Give at most ${max} ${name} per call (you gave ${names.length}).`);
    return Promise.all(names.map(find));
  }
  async function entityFacts(id) {
    const body = await get(`/v1/entities/${id}.json`);
    return { body, all: Object.values(body.facts).flat() };
  }

  async function calendarFor(q, region) {
    const place = splitPlace(q);
    let e;
    try { e = await findEntity(q); } catch (err) { if (!place) throw err; }
    if (place && (!e || e.iso2?.toLowerCase() !== String(q).toLowerCase())) { e = await findEntity(place.country); region = region || place.region; }
    let raw;
    try { raw = await get(`/v1/calendars/${e.id}.json`); } catch { throw new ToolError(`No business-day calendar for ${e.name}.`); }
    let file = null;
    if (raw.subdivisions) { try { file = await get(`/v1/calendars/${e.id}/subdivisions.json`); } catch { file = null; } }
    if (region != null && region !== '') {
      if (!file) throw new ToolError(`No regional calendars for ${e.name}; only the national calendar.`);
      if (!isNationalRegion(file, region)) {
        const r = findSubdivision(file, region);
        if (!r) throw new ToolError(`No region "${region}" in ${e.name}. Known: ${regionList(file).map((x) => `${x.place} (${x.name})`).join(', ')}.`);
        raw = mergeSubdivision(raw, file, r);
      }
    }
    return { raw, cal: makeCalendar(raw), file };
  }
  // Business-day answers carry the calendar's status and sources for the years they touch.
  function withCalendar(raw, cal, a, b, body) {
    const years = statusesBetween(cal, a, b);
    return { country: raw.entity.name, id: raw.entity.id, ...(raw.subdivision?.place ? { region: raw.subdivision.name, place: raw.subdivision.place } : {}), ...body, status: years,
      sources: Object.keys(years).map((y) => raw.years.find((x) => x.year === +y)).filter(Boolean).map((y) => ({ year: y.year, status: y.status, source: raw.sources[y.source_id]?.name, license: raw.sources[y.source_id]?.license?.name, url: y.notice?.url ?? raw.sources[y.source_id]?.url })),
      calendar: raw.url, cite: raw.cite };
  }

  // Holidays that only some regions keep in one year, grouped by holiday: "Farmworkers Day: US-CA".
  function regionalSummary(file, y) {
    const by = new Map();
    for (const r of file.subdivisions) for (const d of r.add) {
      if (!d.date.startsWith(String(y)) || d.kind === 'observed') continue;
      const k = `${d.date}|${d.name}`;
      if (!by.has(k)) by.set(k, { date: d.date, name: d.name, kind: d.kind, places: [] });
      by.get(k).places.push(placeCode(file.iso2, r));
    }
    return [...by.values()].sort((a, b) => a.date.localeCompare(b.date));
  }

  const tools = {
    async search_countries({ query = '', limit = 10 }) {
      const n = norm(query);
      const list = await entities();
      const alias = Object.hasOwn(PLACE_ALIASES, n) ? PLACE_ALIASES[n] : null;
      const score = (e) => {
        if (!n) return 1;
        const name = norm(e.name);
        const local = [...Object.values(e.names ?? {}), e.former_name].filter(Boolean).map(norm);
        if (alias === e.id) return 5;
        if (name === n || e.id === n || e.iso3?.toLowerCase() === n || e.iso2?.toLowerCase() === n || local.includes(n)) return 4;
        if (name.startsWith(n) || local.some((x) => x.startsWith(n))) return 3;
        if (name.includes(n)) return 2;
        if (norm(e.region).includes(n) || norm(e.capital).includes(n)) return 1;
        return 0;
      };
      const hits = list.map((e) => [score(e), e]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, e]) => e);
      const { results, counts } = firstRows(hits, limit, 261);
      return { count: results.length, ...counts, results: results.map(({ api, names, ...e }) => e) };
    },
    async get_country({ country, categories }) {
      const e = await findEntity(country);
      const { body, all } = await entityFacts(e.id);
      const cats = asList(categories, 'categories').flatMap((c) => c.split(',')).map((c) => c.trim().toLowerCase()).filter(Boolean);
      let facts;
      if (cats.length) {
        const known = [...new Set((await fields()).map((f) => f.category))];
        facts = Object.fromEntries(cats.map((c) => choice(c, known, 'categories')).map((c) => [c, (body.facts[c] ?? []).map((f) => slim(f))]));
      } else {
        const byKey = new Map(all.map((f) => [f.field, f]));
        facts = KEY_FIELDS.map((k) => byKey.get(k)).filter(Boolean).map((f) => slim(f));
      }
      return { country: { id: e.id, name: e.name, kind: e.kind, region: e.region, iso3: e.iso3 }, url: body.url, facts, more: cats.length ? undefined : 'Pass "categories" for full sections, or use get_facts for specific fields.' };
    },
    async get_facts({ countries, fields: keys }) {
      const places = asList(countries, 'countries');
      const wanted = asList(keys, 'fields');
      if (!places.length || !wanted.length) throw new ToolError('Give at least one country and one field.');
      const fs = await findAll(wanted, findField, 20, 'fields');
      const results = [];
      for (const e of await findAll(places, findEntity, 20, 'countries')) {
        const { all } = await entityFacts(e.id);
        const byKey = new Map(all.map((f) => [f.field, f]));
        results.push({ country: e.name, id: e.id, facts: fs.map((f) => (byKey.has(f.key) ? slim(byKey.get(f.key)) : { field: f.key, label: f.label, value: null, note: 'No value for this country.' })) });
      }
      return { results };
    },
    async rank_countries({ field, order: direction, limit = 10 }) {
      const order = choice(direction, ['desc', 'asc'], 'order', 'desc');
      const f = await findField(field);
      if (!f.rankable) throw new ToolError(`Field "${f.key}" is not numeric, so it cannot be ranked. Use list_fields with rankable_only.`);
      const r = await get(`/v1/fields/${f.key}/ranking.json`);
      const names = new Map((await entities()).map((e) => [e.id, e.name]));
      const rows = order === 'asc' ? [...r.data].reverse() : r.data;
      const { results, counts } = firstRows(rows, limit, 200);
      return { field: f.key, label: f.label, unit: f.unit, scope: r.scope, of: r.count, order, url: `${SITE}/rank/${f.key}/`, ...counts, results: results.map((x) => ({ country: names.get(x.entity) ?? x.entity, id: x.entity, ...slim(x, x.rank) })) };
    },
    async recent_changes({ country, type: kind, limit = 10 }) {
      const type = choice(kind, EVENT_TYPES, 'type');
      const m = await get('/v1/monitor.json');
      const e = country ? await findEntity(country) : null;
      const list = m.data.filter((ev) => (!type || ev.type === type) && (!e || ev.entity?.id === e.id || ev.changes.some((c) => c.entity === e.id)));
      const pick = (ev) => {
        const changes = e ? ev.changes.filter((c) => c.entity === e.id) : ev.changes.slice(0, 5);
        return {
          date: ev.date, type: ev.type, title: ev.title, summary: ev.summary, places: ev.places, changes_total: ev.changes_total,
          changes: changes.map((c) => ({ country: c.name, field: c.field, label: c.label, previous: { value: c.previous.value, period: c.previous.period, source: c.previous.source.name, license: c.previous.license.name ?? c.previous.license.id }, current: { value: c.current.value, period: c.current.period, source: c.current.source.name, license: c.current.license.name ?? c.current.license.id }, url: c.url })),
          url: ev.url, cite: ev.cite,
        };
      };
      const { results, counts } = firstRows(list, limit, 50);
      return { since: m.since, page: m.pages.main, rss: m.feeds.rss, count: list.length, ...counts, results: results.map(pick) };
    },
    async is_working_day({ country, region, date }) {
      const { raw, cal } = await calendarFor(country, region);
      return withCalendar(raw, cal, date, date, dayInfo(cal, date));
    },
    async add_working_days({ country, region, date, days }) {
      const { raw, cal } = await calendarFor(country, region);
      const r = addWorkingDays(cal, date, days == null || days === '' ? NaN : Number(days));
      return withCalendar(raw, cal, date, r.date, { date, days: Number(days), result: r.date, result_day: r.info, holidays_skipped: r.skipped });
    },
    async count_working_days({ country, region, start, end }) {
      const { raw, cal } = await calendarFor(country, region);
      return withCalendar(raw, cal, start, end, countWorkingDays(cal, start, end));
    },
    async get_holiday_calendar({ country, region, year }) {
      const { raw, file } = await calendarFor(country, region);
      const y = Number(year ?? new Date().getUTCFullYear());
      const info = raw.years.find((x) => x.year === y);
      if (!info) throw new ToolError(`The ${raw.entity.name} calendar covers ${raw.years.map((x) => x.year).join(', ')}.`);
      const src = raw.sources[info.source_id];
      return { country: raw.entity.name, id: raw.entity.id, year: y, status: info.status, weekend: raw.weekend_names, working_days: info.working_days,
        days: raw.days.filter((d) => d.date.startsWith(String(y))).map(({ source_id, license_id, ...d }) => d),
        source: src?.name, license: src?.license?.name, url: info.notice?.url ?? src?.url, notice: info.notice, calendar: raw.url, cite: raw.cite,
        ...(raw.subdivision?.place ? { region: raw.subdivision.name, place: raw.subdivision.place, national_calendar: raw.national_calendar } : {}),
        ...(file && !raw.subdivision?.place ? { regional_holidays: regionalSummary(file, y), regions: regionList(file), regional_calendars: file.url } : {}) };
    },
    async get_travel_advisories({ country, min_level: min }) {
      const min_level = rowLimit(min, 4, 4); // a whole number from 1 to 4
      const all = await get('/v1/advisories.json');
      if (country) {
        const e = await findEntity(country);
        const p = all.data.find((x) => x.entity_id === e.id);
        if (!p) throw new ToolError(`No travel advisories for ${e.name}.`);
        return { ...p, scale: all.scale, retrieved_at: all.retrieved_at, sources: all.issuers.map((i) => ({ government: i.government, source: i.name, license: i.license?.name })), cite: all.cite };
      }
      const list = all.data.filter((p) => p.consensus && p.consensus.level >= min_level).sort((a, b) => b.consensus.level - a.consensus.level || a.name.localeCompare(b.name));
      return { min_level, count: list.length, scale: all.scale, retrieved_at: all.retrieved_at, page: all.page, results: list.map((p) => ({ country: p.name, id: p.entity_id, consensus: p.consensus, advisories: p.advisories.map((a) => ({ government: a.government, level: a.level, native_text: a.native_text, url: a.url })) })) };
    },
    async get_advisory_history({ country, issuer: gov, since }) {
      const issuer = choice(gov, ISSUERS, 'issuer');
      if (since) parseDate(since, 'since');
      const e = await findEntity(country);
      let p;
      try { p = await get(`/v1/advisories/${e.id}.json`); } catch { throw new ToolError(`No travel advisories for ${e.name}.`); }
      const keep = (x, d) => (!issuer || x.issuer === issuer) && (!since || d >= since);
      return { country: p.name, id: p.entity_id, scale: p.scale, consensus: p.consensus, history: p.history.filter((x) => keep(x, x.retrieved_at)), changes: p.changes.filter((x) => keep(x, x.date)), cite: p.cite };
    },
    async get_advisory_alerts({ country, since, levels_only = false, issuer: iss, limit = 20 }) {
      const issuer = choice(iss, ISSUERS, 'issuer');
      if (since) parseDate(since, 'since');
      const all = await get('/v1/advisories/alerts.json');
      const e = country ? await findEntity(country) : null;
      if (e && !all.names[e.id]) throw new ToolError(`No travel advisories for ${e.name}.`);
      const list = all.data.filter((a) => (!e || a.entity_id === e.id) && (!since || a.date >= since) && (!issuer || a.issuer === issuer) && (!levels_only || a.kind !== 'updated'));
      const gov = Object.fromEntries(all.issuers.map((i) => [i.id, i.government]));
      const { results, counts } = firstRows(list, limit, 100, 20);
      return {
        ...(e ? { country: e.name, id: e.id } : {}), count: list.length, ...counts, history_since: all.history_since, retrieved_at: all.retrieved_at, kinds: all.kinds, scale: all.scale,
        results: results.map((a) => ({ ...a, country: all.names[a.entity_id]?.en ?? a.entity_id, government: gov[a.issuer] ?? a.issuer })),
        feed: e ? `${SITE}/v1/advisories/alerts/${e.id}.xml` : all.feeds.rss, page: e ? `${SITE}/travel-advisories/alerts/#${e.id}` : all.page,
        sources: all.issuers.map((i) => ({ government: i.government, source: i.name, license: i.license?.name })), cite: all.cite,
      };
    },
    async get_food_trade({ country, crop, measure, limit = 10 }) {
      const slug = choice(crop && String(crop).trim().replace(/[\s-]+/g, '_'), CROPS, 'crop')?.replace(/_/g, '-');
      const m = choice(measure, MEASURES, 'measure', 'production');
      const c = slug ? await get(`/v1/food/${slug}.json`) : null;
      if (country) {
        const e = await findEntity(country);
        const all = await get('/v1/food/countries.json');
        const p = all.data.find((x) => x.entity_id === e.id);
        const base = { country: e.name, id: e.id, marketing_year: all.marketing_year, source: all.source.publisher + ', ' + all.source.dataset, license: all.source.license, retrieved_at: all.retrieved_at, notes: all.notes };
        if (!p) throw new ToolError(`No USDA crop figures for ${e.name}. For a European Union member, ask for country "european-union": USDA reports most EU crops as one total.`);
        const crops = c ? p.crops.filter((x) => x.crop === c.crop) : p.crops;
        return { ...base, ...(p.eu_note ? { eu_note: p.eu_note } : {}), crops, ...(c && !crops.length ? { note: `USDA lists no ${c.name.toLowerCase()} figures for ${e.name} on its own.` } : {}), url: p.url, cite: p.cite };
      }
      if (c) {
        const { results, counts } = firstRows(c.rankings[m], limit, 200);
        return { crop: c.crop, name: c.name, measure: m, marketing_year: c.marketing_year, world_tonnes: c.world_tonnes[m], unit: 'tonnes', ...counts, results, source: c.source.publisher + ', ' + c.source.dataset, license: c.source.license, retrieved_at: c.retrieved_at, notes: c.notes, url: c.url, cite: c.cite };
      }
      const hub = await get('/v1/food.json');
      return { marketing_year: hub.marketing_year, crops: hub.crops, source: hub.source.publisher + ', ' + hub.source.dataset, license: hub.source.license, retrieved_at: hub.retrieved_at, notes: hub.notes, url: `${SITE}/food/`, cite: hub.cite };
    },
    async get_local_time({ place, at }) {
      const t = await get('/v1/time.json');
      const when = at == null || at === '' ? new Date() : parseInstant(at);
      const q = String(place ?? '').trim();
      const n = norm(q);
      let zone, p = null, city = null;
      if (/^(utc|gmt|z|zulu)$/i.test(q)) zone = 'UTC';
      else if ((city = t.cities.find((c) => c.slug === q || norm(c.name) === n))) { zone = city.zone; p = t.places.find((x) => x.id === city.country); }
      else if (q.includes('/')) {
        // Any spelling the tz database accepts: "america/chicago", "US/Pacific", "Asia/Calcutta".
        const canonical = (z) => new Intl.DateTimeFormat('en', { timeZone: z }).resolvedOptions().timeZone;
        let same;
        try { same = canonical(q); } catch { throw new ToolError(`"${q}" is not an IANA time zone.`); }
        const listed = t.places.flatMap((x) => x.time_zones.map((z) => [z.zone, x]));
        const row = listed.find(([z]) => z.toLowerCase() === q.toLowerCase()) ?? listed.find(([z]) => canonical(z) === same);
        zone = row?.[0] ?? same;
        p = row?.[1] ?? null;
      } else {
        // A country, or a capital city ("Tokyo", "Mexico City"), which keeps its country's capital zone.
        let e;
        try { e = await findEntity(q); } catch (err) {
          const inCapital = n ? t.places.filter((x) => norm(String(x.capital ?? '').split(/[(,;]/)[0]) === n) : [];
          if (inCapital.length !== 1) throw err;
          e = inCapital[0];
        }
        p = t.places.find((x) => x.id === e.id);
        if (!p) throw new ToolError(`No time zone data for ${e.name}.`);
        zone = p.capital_time_zone;
      }
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'long' }).formatToParts(when).map((x) => [x.type, x.value]));
      const offMin = offsetMinutes(zone, when);
      const off = offsetText(offMin);
      const date = `${parts.year}-${parts.month}-${parts.day}`;
      const zinfo = p?.time_zones.find((z) => z.zone === zone);
      // Holidays are known for some years only; outside them, say so rather than "not a holiday".
      const known = t.holiday_years.map(Number).includes(Number(parts.year)) && p?.holidays.length > 0;
      const hol = p?.holidays.find((h) => h.date === date);
      const next = p?.holidays.find((h) => h.date > date);
      return {
        place: city ? city.name : p ? p.name : zone, ...(p ? { country: p.name, id: p.id } : {}), zone,
        local_time: `${date}T${parts.hour}:${parts.minute}:${parts.second}${off}`, weekday: parts.weekday, utc_offset: `UTC${off}`, utc_offset_minutes: offMin,
        ...(zinfo ? { standard_offset_minutes: zinfo.utc_offset_minutes, daylight_saving_now: zinfo.summer_offset_minutes != null && offMin === zinfo.summer_offset_minutes } : {}),
        ...(p ? { weekend_day: p.weekend.includes(parts.weekday), public_holiday: hol?.name ?? null, next_public_holiday: (known && next) || null, ...(known ? {} : { holidays_note: p.holidays.length ? `Public holidays are listed for ${t.holiday_years.join(', ')} only, so public_holiday is unknown for this date.` : `No public holiday list for ${p.name}, so public_holiday is unknown.` }), daylight_saving: p.daylight_saving, other_time_zones: p.time_zones.filter((z) => z.zone !== zone).map((z) => ({ zone: z.zone, utc_offset: `UTC${offsetText(offsetMinutes(z.zone, when))}` })) } : {}),
        instant_utc: when.toISOString(),
        page: city ? city.page : p ? p.page : t.pages.utc,
        sources: t.sources.map((s) => ({ name: s.name, license: s.license, url: s.url })), retrieved_at: t.retrieved_at,
        note: 'Local time is computed with the server\'s copy of the IANA tz rules; offsets, daylight saving dates and holidays are from the cited sources.',
        cite: t.cite,
      };
    },
    async resolve_cia_factbook_link({ url }) {
      if (!url || String(url).length > 2000) throw new ToolError('Pass one old CIA World Factbook link (under 2000 characters).');
      const M = await get('/v1/cia-factbook-links.json');
      const r = linkResult(resolveCiaLink(String(url), M), M);
      if (r.error) throw new ToolError(`${r.error} Pass a link that starts with https://www.cia.gov/ (or an Internet Archive copy of one).`);
      return r;
    },
    async check_page_for_cia_links({ page_url: page }) {
      if (typeof page !== 'string' || !page.trim()) throw new ToolError('Pass page_url, the address of one public web page.');
      if (!checkPage) throw new ToolError('Pages can\'t be opened from here right now. Pass each cia.gov link to resolve_cia_factbook_link instead.');
      if (++pageChecks > MAX_PAGE_CHECKS) throw new ToolError(`At most ${MAX_PAGE_CHECKS} pages can be checked per request. Send the rest separately.`);
      try { return await checkPage(page); } catch (e) {
        if (e instanceof PageError) throw new ToolError(e.message);
        throw e;
      }
    },
    async list_fields({ category: cat, query, rankable_only = false }) {
      const words = norm(query).split(' ').filter(Boolean);
      const catalog = await fields();
      const category = choice(cat, [...new Set(catalog.map((f) => f.category))], 'category');
      const list = catalog.filter((f) => f.tier !== 'premium' && (!category || f.category === category) && (!rankable_only || f.rankable) && words.every((w) => norm(`${f.label} ${f.key}`).includes(w)));
      return { count: list.length, fields: list.map((f) => ({ key: f.key, label: f.label, category: f.category, unit: f.unit, rankable: f.rankable })) };
    },
  };

  async function handle(msg) {
    // A client's answer to a server request: this server sends none, so there is nothing to do.
    if (msg?.jsonrpc === '2.0' && msg.method === undefined && ('result' in msg || 'error' in msg)) return null;
    const { id, method } = msg ?? {};
    const params = msg?.params ?? {};
    const ok = (result) => ({ jsonrpc: '2.0', id, result });
    const fail = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
    if (msg?.jsonrpc !== '2.0' || typeof method !== 'string') return fail(-32600, 'Invalid request');
    if (id === undefined) return null; // notification: nothing to answer
    switch (method) {
      case 'initialize': {
        const v = PROTOCOL_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOL_VERSIONS[0];
        return ok({ protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS });
      }
      case 'ping': return ok({});
      case 'tools/list': return ok({ tools: TOOLS });
      case 'tools/call': {
        const fn = Object.hasOwn(tools, String(params.name)) ? tools[params.name] : null;
        if (!fn) return fail(-32602, `Unknown tool: ${params.name}`);
        try {
          const data = await fn(params.arguments ?? {});
          return ok({ content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError: false });
        } catch (err) {
          if (err instanceof ToolError || err instanceof CalendarError) return ok({ content: [{ type: 'text', text: err.message }], isError: true });
          return ok({ content: [{ type: 'text', text: 'The Diplomatica data could not be read. Try again shortly.' }], isError: true });
        }
      }
      case 'resources/list': return ok({ resources: [] });
      case 'prompts/list': return ok({ prompts: [] });
      default: return fail(-32601, `Method not found: ${method}`);
    }
  }

  return { handle, tools };
}

const CORS = {
  'X-Content-Type-Options': 'nosniff',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};
const json = (body, status = 200) => new Response(body == null ? null : JSON.stringify(body), { status, headers: { ...CORS, ...(body == null ? {} : { 'Content-Type': 'application/json' }) } });

const MAX_BODY = 64 * 1024;
const MAX_BATCH = 20;

// HTTP entry point: POST JSON-RPC in, JSON out. No sessions, no server-sent events.
// onMessage (optional) sees the parsed JSON-RPC body, for anonymous usage counts.
export async function handleRequest(request, loadJson, onMessage, options) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ name: SERVER_INFO.title, description: 'MCP server (Streamable HTTP). Connect an MCP client to this URL; it accepts JSON-RPC over POST.', docs: `${SITE}/mcp-server/` }), { status: 405, headers: { ...CORS, Allow: 'POST, OPTIONS', 'Content-Type': 'application/json' } });
  }
  // Keep requests small: a JSON-RPC call is a few hundred bytes, so 64 KB and 20 calls
  // per batch are generous while stopping one request from fanning out into thousands.
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: `Request body over ${MAX_BODY} bytes` } }, 413);
  let msg;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: `Request body over ${MAX_BODY} bytes` } }, 413);
    msg = JSON.parse(text);
  } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  if (onMessage) { try { onMessage(msg); } catch { /* never break a call */ } }
  const server = createServer(loadJson, options);
  if (Array.isArray(msg)) {
    if (!msg.length) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } }, 400);
    if (msg.length > MAX_BATCH) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: `At most ${MAX_BATCH} calls per batch` } }, 400);
    const out = (await Promise.all(msg.map(server.handle))).filter(Boolean);
    return out.length ? json(out) : json(null, 202);
  }
  const out = await server.handle(msg);
  return out ? json(out) : json(null, 202);
}
