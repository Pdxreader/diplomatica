// Diplomatica World Quiz (/teach/quiz/): study guides, practice tests, question cards
// and a large multiple-choice question bank for middle and high school quiz teams.
//
// Every question is generated at build time from the current_value view, so each
// answer carries the source, period and license of the fact it rests on. Generation
// is deterministic (seeded by the question id), so the same data gives the same
// questions, options and tests on every build.
import { getEntities, getMedia, currentValue, groupMembers, getGroups, rankOf, formatNum, getField, getLicenses, nameIn, NameIn } from './data.js';
import { citeOf } from './lessons.js';
import fs from 'node:fs';

export const QUIZ_NAME = 'Diplomatica World Quiz';
export const QUIZ_DATE = '2026-12-23';

export const QUIZ_LEVELS = [
  {
    id: 'middle', label: 'Middle school', grades: 'Grades 6 to 8', ages: 'Ages 11 to 14',
    tests: 12, perTest: 25, deckSize: 48,
    blurb: 'Capitals, flags, maps, borders, mountains, languages, money and how countries work together. No military or conflict content.',
  },
  {
    id: 'high', label: 'High school', grades: 'Grades 9 to 12', ages: 'Ages 14 to 18',
    tests: 12, perTest: 30, deckSize: 48,
    blurb: 'Everything in the middle school set plus government, independence, economy and trade, population trends, and an optional alliances and defense round.',
  },
];
export const quizLevel = (id) => QUIZ_LEVELS.find((l) => l.id === id);

// Topics. `levels` says which banks include it; `sensitive` topics are high school
// only, optional, and carry a teacher note.
export const TOPICS = [
  { id: 'capitals', code: 'CAP', name: 'Capital cities', levels: ['middle', 'high'] },
  { id: 'flags', code: 'FLG', name: 'Flags', levels: ['middle', 'high'] },
  { id: 'maps', code: 'MAP', name: 'Mystery maps', levels: ['middle', 'high'] },
  { id: 'pictures', code: 'PIC', name: 'Picture round', levels: ['middle', 'high'] },
  { id: 'regions', code: 'REG', name: 'World regions', levels: ['middle', 'high'] },
  { id: 'borders', code: 'BOR', name: 'Borders and coastlines', levels: ['middle', 'high'] },
  { id: 'landforms', code: 'MTN', name: 'Mountains and high points', levels: ['middle', 'high'] },
  { id: 'size', code: 'SIZ', name: 'Size, population and time zones', levels: ['middle', 'high'] },
  { id: 'culture', code: 'CUL', name: 'Languages, money and symbols', levels: ['middle', 'high'] },
  { id: 'groups', code: 'GRP', name: 'Countries working together', levels: ['middle', 'high'] },
  { id: 'government', code: 'GOV', name: 'Government and independence', levels: ['high'] },
  { id: 'economy', code: 'ECO', name: 'Economy and trade', levels: ['high'] },
  { id: 'people', code: 'POP', name: 'Population and society', levels: ['high'] },
  {
    id: 'defense', code: 'DEF', name: 'Alliances and defense (optional)', levels: ['high'], sensitive: true,
    teacherNote: 'This optional round covers alliance membership, military service laws and defense spending as neutral facts. It contains no questions about wars, casualties or weapons. Skip it if it does not suit your event, and present every country without judgment.',
  },
];
export const topicsFor = (level) => TOPICS.filter((t) => t.levels.includes(level));
export const getTopic = (id) => TOPICS.find((t) => t.id === id);

// ---------------------------------------------------------------- helpers

const strip = (s) => String(s ?? '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const itemText = (obs, label) => strip(obs?.value?.items?.find((i) => i.label === label)?.text);
const textOf = (obs) => strip(obs?.value?.text ?? obs?.value_text ?? (obs?.value?.items ? obs.value.items.map((i) => i.text).join('; ') : ''));
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, ' ').trim();
const LETTERS = ['A', 'B', 'C', 'D'];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = hash(String(seed));
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(arr, r) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Code for a mystery map file name, so the URL does not give the answer away.
export const mapCode = (id) => `m${hash(`map:${id}`).toString(36)}`;
// The locator map with the country's own name and capital label removed.
export function mysteryMapSvg(id) {
  return fs.readFileSync(`public${getMedia(id).locator_map.path}`, 'utf8')
    .replace(/<title id="t">[^<]*<\/title>/, '<title id="t">Mystery country map. Map data: Natural Earth (public domain). Map: Diplomatica, CC BY 4.0.</title>')
    .replace(/<text class="capl"[^>]*>[^<]*<\/text>/g, '');
}
export const photoCode = (id) => `p${hash(`photo:${id}`).toString(36)}`;

const once = (fn) => { let v; let done = false; return () => (done ? v : ((done = true), (v = fn()))); };
const sovereign = once(() => getEntities().filter((e) => e.kind === 'sovereign'));
const byId = once(() => new Map(sovereign().map((e) => [e.id, e])));

// Names as other Factbook fields write them (border lists, trade partners).
const ALIASES = {
  us: 'united-states', usa: 'united-states', 'united states': 'united-states', uk: 'united-kingdom', 'united kingdom': 'united-kingdom',
  uae: 'united-arab-emirates', 's korea': 'south-korea', 'south korea': 'south-korea', 'korea south': 'south-korea', 'n korea': 'north-korea', 'korea north': 'north-korea',
  'democratic republic of congo': 'democratic-republic-of-the-congo', drc: 'democratic-republic-of-the-congo', 'republic of congo': 'republic-of-the-congo',
  'cote d ivoire': 'cote-divoire', "cote divoire": 'cote-divoire', 'czech republic': 'czechia', burma: 'burma', myanmar: 'burma', turkiye: 'turkey',
  'bosnia herzegovina': 'bosnia-and-herzegovina', 'timor leste': 'timor-leste', 'east timor': 'timor-leste', 'holy see vatican city': 'holy-see', 'vatican city': 'holy-see',
  'north macedonia': 'north-macedonia', macedonia: 'north-macedonia', swaziland: 'eswatini', gambia: 'the-gambia', bahamas: 'the-bahamas', 'hong kong': null,
};
const nameIndex = once(() => {
  const m = new Map();
  for (const e of sovereign()) { m.set(norm(e.name), e.id); if (e.name_local) m.set(norm(e.name_local), e.id); if (e.former_name) m.set(norm(e.former_name), e.id); }
  for (const [k, v] of Object.entries(ALIASES)) if (v && byId().has(v)) m.set(k, v);
  return m;
});
const idFromName = (name) => nameIndex().get(norm(String(name).replace(/\([^)]*\)/g, ''))) ?? null;

// Regions for choosing believable wrong answers: countries in the same part of the world.
const regionPool = (e) => sovereign().filter((x) => x.region === e.region && x.id !== e.id);
const popRank = (id) => rankOf(id, 'people.population')?.rank ?? 150;
// Better known countries are easier. Base difficulty 1 to 3, shifted by population rank.
const diff = (base, id) => Math.max(1, Math.min(3, base + (popRank(id) > 110 ? 1 : 0) - (popRank(id) <= 35 ? 1 : 0)));

const listJoin = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const page = (id, key) => `/country/${id}/${key ? `#${key}` : ''}`;

function mediaCite(m) {
  const lic = getLicenses().get(m.license_id);
  return { source: m.kind === 'flag' ? `Flag image: ${m.creator} (flag-icons v7.5.0)` : m.kind === 'photo' ? `Photo: ${m.creator}, Wikimedia Commons` : `Map: Diplomatica, from ${m.based_on ?? 'Natural Earth'}`, source_url: m.source_url, period: `retrieved ${m.retrieved}`, license: m.license_name ?? lic?.name ?? m.license_id, license_url: m.license_url ?? lic?.url ?? null, source_id: `media:${m.kind}`, license_id: m.license_id };
}
const dedupeCites = (cites) => { const seen = new Set(); return cites.filter((c) => { const k = `${c.source}|${c.period}|${c.license}`; return seen.has(k) ? false : (seen.add(k), true); }); };

// Build one multiple-choice question: the right answer plus three distinct wrong ones,
// in a shuffled order seeded by the question id.
function mc({ id, topic, base, entity, q, open, answer, wrong, explain, obs = [], image = null, extraCites = [], fieldKey = null, sensitive = false }) {
  const r = rng(id);
  const seen = new Set([norm(answer)]);
  const picks = [];
  for (const w of shuffle(wrong, r)) {
    const n = norm(w);
    if (!w || seen.has(n) || n.includes(norm(answer)) || norm(answer).includes(n)) continue;
    seen.add(n); picks.push(w);
    if (picks.length === 3) break;
  }
  if (picks.length < 3) return null;
  const options = shuffle([answer, ...picks], r);
  return {
    id, topic, difficulty: typeof base === 'number' && entity ? diff(base, entity) : base,
    q, open: open ?? null, options, answer: options.indexOf(answer), answerText: answer, explain,
    image, entity: entity ?? null, page: entity ? page(entity, fieldKey) : null, sensitive,
    cites: dedupeCites([...obs.filter(Boolean).map(citeOf), ...extraCites]),
  };
}

// ---------------------------------------------------------------- facts

// Capital city name, or null where a country has more than one capital or none.
// Israel's capital is disputed internationally; it is left out of quiz questions.
const SPLIT_CAPITALS = new Set(['israel', 'benin', 'bolivia', 'burma', 'burundi', 'cote-divoire', 'eswatini', 'south-africa', 'sri-lanka', 'nauru']);
const capitalOf = (id) => {
  if (SPLIT_CAPITALS.has(id)) return null;
  const obs = currentValue(id, 'government.capital');
  let name = obs?.value_text ?? itemText(obs, 'name');
  if (!name) return null;
  name = strip(name).split(/;| \(| in /)[0].trim();
  return name && name.length < 40 ? { name, obs } : null;
};

const regionOf = (id) => {
  const obs = currentValue(id, 'geography.map_references');
  let t = textOf(obs);
  if (/^metropolitan France/.test(t)) t = 'Europe';
  return /^(Asia|Europe|Africa|Central America and the Caribbean|South America|Oceania|Middle East|Southeast Asia|North America)$/.test(t) ? { name: t, obs } : null;
};
const FACTBOOK_REGIONS = ['Africa', 'Asia', 'Central America and the Caribbean', 'Europe', 'Middle East', 'North America', 'Oceania', 'South America', 'Southeast Asia'];

const neighborsOf = (id) => {
  const obs = currentValue(id, 'geography.land_boundaries');
  const t = itemText(obs, 'border countries');
  if (!t) return { ids: [], obs };
  const ids = [...new Set(t.split(/;/).map((p) => idFromName(p.replace(/[\d.,]+\s*km.*$/, '').trim())).filter(Boolean))];
  // Morocco and Mauritania only meet through Western Sahara, whose status is disputed.
  const other = { morocco: 'mauritania', mauritania: 'morocco' }[id];
  const note = other ? ' Western Sahara, a disputed territory, lies between Morocco and Mauritania.'
    : id === 'denmark' ? ' Denmark meets Canada on tiny Hans Island, off Greenland.' : '';
  return { ids: ids.filter((x) => x !== other), obs, text: t, note };
};
// Pairs that meet only through an overseas territory or a disputed area: never offered as
// "not a neighbor", because a well-read student could argue the point.
const ARGUABLE_BORDERS = [['morocco', 'mauritania'], ['afghanistan', 'india'], ['france', 'netherlands'], ['france', 'brazil'], ['france', 'suriname'], ['united-kingdom', 'spain'], ['united-kingdom', 'cyprus']];
const arguableBorder = (a, b) => ARGUABLE_BORDERS.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

const coastOf = (id) => {
  const obs = currentValue(id, 'geography.coastline');
  if (!obs) return null;
  return { landlocked: /landlocked/i.test(textOf(obs)) || obs.value_num === 0, obs };
};

// Left out: Israel (the Golan Heights are disputed), Burma and Kosovo (two peaks are
// both claimed as the highest) and Saudi Arabia (the source names a range, not a peak).
const NO_HIGH_POINT = new Set(['israel', 'burma', 'kosovo', 'saudi-arabia']);
const HIGH_POINT_NAMES = { armenia: 'Mount Aragats' };
const highPointOf = (id) => {
  if (NO_HIGH_POINT.has(id)) return null;
  const obs = currentValue(id, 'geography.elevation');
  const t = itemText(obs, 'highest point');
  if (!t) return null;
  const m = t.match(/^(.+?)\s+(-?[\d,.]+)\s*m\b/);
  if (!m) return null;
  const name = HIGH_POINT_NAMES[id] ?? m[1].replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  if (name.length > 38 || /[;:\d]|unnamed|location|point on|\bkm\b|golf/i.test(name)) return null;
  return { name, height: m[2], obs };
};

// Never offered as a wrong answer: official languages the source does not mark as official,
// and close relatives of the national language under another name.
const NOT_WRONG_LANGUAGE = {
  morocco: 'Tamazight', algeria: 'Tamazight', colombia: 'Quechua',
  indonesia: 'Bahasa Malaysia, Malay', malaysia: 'Bahasa Indonesia', brunei: 'Bahasa Indonesia, Bahasa Malaysia',
  tajikistan: 'Dari, Persian Farsi', iran: 'Dari, Tajik', afghanistan: 'Tajik, Persian Farsi',
};
const officialLanguages = (id) => {
  const obs = currentValue(id, 'people.languages');
  const t = itemText(obs, 'Languages') || textOf(obs);
  const langs = [];
  // Split on commas and semicolons, but not inside brackets.
  for (const tok of t.split(/[,;](?![^(]*\))/)) {
    // Only languages official in the whole country, not in one region ("official in Burgenland").
    if (!/\(official/.test(tok) || /official in |regional|only in |locally used/.test(tok)) continue;
    const name = tok.replace(/\(.*$/, '').replace(/\s+only\s*$/, '').replace(/[\d.%]+/g, '').replace(/^\s*(note|and)\b.*?-?\s*/i, '').trim();
    if (/^[A-Z][A-Za-z' -]{2,24}$/.test(name) && !/languages?$/i.test(name)) langs.push(name);
  }
  // Everything the source says about languages, notes included, so that a language named
  // anywhere is never offered as a wrong answer.
  const all = strip(`${t} ${obs?.value?.text ?? ''} ${obs?.value?.note ?? ''} ${NOT_WRONG_LANGUAGE[id] ?? ''}`);
  const partial = (all.match(/\bofficial\b/g) ?? []).length > new Set(langs).size;
  return { langs: [...new Set(langs)], text: all, partial, obs };
};

const dn = new Intl.DisplayNames(['en'], { type: 'currency' });
// Currencies changed after the latest exchange rate on file, with the source of the change.
const CURRENCY_NOW = {
  bulgaria: { code: 'EUR', since: 'Bulgaria replaced the lev with the euro on 1 January 2026.', cite: { source: 'European Central Bank, "Bulgaria joins the euro area"', source_url: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260101~c830245e42.en.html', period: '2026', source_id: 'ecb-press', license_id: 'facts-cited' } },
};
const CURRENCY_NAMES = { GYD: 'Guyanese Dollar' };
// Money that is also legal tender next to the national currency, so never a wrong answer.
const ALSO_USED = { bhutan: ['INR'], lesotho: ['ZAR'], eswatini: ['ZAR'], namibia: ['ZAR'], panama: ['USD'], zimbabwe: ['USD', 'ZAR'], liberia: ['USD'], cambodia: ['USD'] };
const currencyOf = (id) => {
  const now = CURRENCY_NOW[id];
  if (now) {
    const lic = getLicenses().get(now.cite.license_id);
    return { name: dn.of(now.code), code: now.code, note: ` ${now.since}`, cites: [{ ...now.cite, license: lic?.name ?? now.cite.license_id, license_url: lic?.url ?? null }] };
  }
  const obs = currentValue(id, 'economy.exchange_rates');
  const t = strip(obs?.value?.items?.[0]?.text ?? '');
  const m = t.match(/\(([A-Z]{3})(?:\/[A-Z]{3})?\)/);
  if (!m) return null;
  let name;
  try { name = dn.of(m[1]); } catch { return null; }
  if (!name || name === m[1]) return null;
  name = CURRENCY_NAMES[m[1]] ?? name.replace(/\s*\(.*\)$/, '').replace(/ & /g, ' and ');
  return { name, code: m[1], obs };
};

const tldOf = (id) => {
  if (id === 'kosovo') return null; // .xk is a placeholder that is not in use on the internet
  const obs = currentValue(id, 'communications.internet_country_code');
  const m = textOf(obs).match(/^\.[a-z]{2}\b/);
  return m ? { code: m[0], obs } : null;
};

const symbolOf = (id) => {
  if (id === 'iran') return null; // the lion has not been an official symbol since 1979
  const obs = currentValue(id, 'government.national_symbol_s');
  const t = textOf(obs);
  // Weapons appear in a few national symbols; they are left out of the quiz.
  if (!t || /^no official/i.test(t) || /rifle|sword|spear|gun|weapon|cannon|machete|dagger|kris|bow and arrow/i.test(t)) return null;
  const first = t.replace(/\([^)]*\)/g, '').split(/[;,]/)[0].replace(/\s+/g, ' ').trim();
  if (first.length < 3 || first.length > 32 || /^(a|an|the) /i.test(first) && first.length > 28) return null;
  return { name: first, text: t, obs };
};

const GOV_BUCKETS = [
  ['absolute monarchy', /absolute monarchy/],
  ['constitutional monarchy', /constitutional monarchy|Commonwealth realm/],
  ['communist state', /communist/],
  ['semi-presidential republic', /semi-presidential republic/],
  ['presidential republic', /presidential republic/],
  ['parliamentary republic', /parliamentary (democratic )?republic/],
];
// Left out: countries under military or transitional rule, where the constitution's label
// does not describe who governs, and Somalia, whose 2026 constitution mixes both systems.
const NO_GOV = new Set(['mali', 'burkina-faso', 'guinea-bissau', 'madagascar', 'sudan', 'haiti', 'somalia']);
// Labels that experts apply to the same country, so they never appear as each other's wrong answer.
const GOV_OVERLAP = {
  'semi-presidential republic': ['presidential republic', 'parliamentary republic'],
  'presidential republic': ['semi-presidential republic'], 'parliamentary republic': ['semi-presidential republic'],
  'absolute monarchy': ['constitutional monarchy'], 'constitutional monarchy': ['absolute monarchy'],
};
const govOf = (id) => {
  if (NO_GOV.has(id)) return null;
  const obs = currentValue(id, 'government.government_type');
  const t = textOf(obs);
  if (!t || /dictatorship|authoritarian|in name|transition|formerly|free association|theocra|military|Cyprus|co-principality/i.test(t)) return null;
  const b = GOV_BUCKETS.find(([, re]) => re.test(t));
  return b ? { name: b[0], text: t, obs } : null;
};

const FROM_NAMES = { 'the uk': 'the United Kingdom', uk: 'the United Kingdom', 'the soviet union': 'the Soviet Union', 'soviet union': 'the Soviet Union', 'the netherlands': 'the Netherlands', netherlands: 'the Netherlands', 'the us': 'the United States', us: 'the United States', 'new zealand-administered un trusteeship': null };
const independenceOf = (id) => {
  const obs = currentValue(id, 'government.independence');
  const t = textOf(obs);
  const m = t.match(/^(\d{1,2} [A-Z][a-z]+ \d{4}) \(from ([^)]+)\)/);
  if (!m) return null;
  const raw = m[2].trim();
  const from = FROM_NAMES[raw.toLowerCase()] ?? (/^[A-Z][a-z]+$/.test(raw) ? raw : null);
  return from ? { date: m[1], year: m[1].slice(-4), from, obs } : null;
};

const PARTNER_POOL = ['united-states', 'china', 'germany', 'japan', 'india', 'france', 'united-kingdom', 'netherlands', 'italy', 'south-korea', 'united-arab-emirates', 'russia', 'brazil', 'spain', 'switzerland', 'singapore', 'turkey', 'canada', 'mexico', 'saudi-arabia', 'south-africa', 'indonesia', 'belgium', 'thailand', 'australia', 'poland', 'vietnam', 'malaysia'];
const topExportPartner = (id) => {
  const obs = currentValue(id, 'economy.exports_partners');
  const t = textOf(obs);
  const parts = t.replace(/\(\d{4}\)\s*$/, '').split(',').map((p) => p.trim().replace(/\s*[\d.]+%$/, ''));
  const ids = parts.map(idFromName);
  if (!ids[0] || ids[0] === id) return null;
  const pct = t.match(/^[^,]*?([\d.]+)%/)?.[1];
  return { id: ids[0], pct, listed: new Set(ids.filter(Boolean)), year: t.match(/\((\d{4})\)\s*$/)?.[1] ?? obs?.period, obs };
};

const RELIGION_GROUPS = [
  ['Christianity', /^(Christian|Roman Catholic|Catholic|Protestant|Orthodox|Eastern Orthodox|Georgian Orthodox|Armenian Apostolic|Evangelical|Lutheran|Anglican|Ethiopian Orthodox)/i],
  ['Islam', /^(Muslim|Islam|Sunni|Shia)/i],
  ['Buddhism', /^(Buddhist|Buddhism|Theravada)/i],
  ['Hinduism', /^Hindu/i],
  ['Judaism', /^Jewish/i],
];
const majorityReligion = (id) => {
  if (id === 'united-kingdom') return null; // the figure is from 2011; under half were Christian in the 2021 census
  const obs = currentValue(id, 'people.religions');
  const t = textOf(obs);
  const m = t.match(/^([A-Za-z ]+?)\s*(?:\([^)]*\)\s*)?([\d.]+)%/);
  if (!m || Number(m[2]) < 55) return null;
  const g = RELIGION_GROUPS.find(([, re]) => re.test(m[1].trim()));
  return g ? { name: g[0], label: m[1].trim(), pct: m[2], obs } : null;
};

// ---------------------------------------------------------------- generators

function* capitals() {
  const all = sovereign().map((e) => [e, capitalOf(e.id)]).filter(([, c]) => c);
  const capsIn = (e) => all.filter(([x]) => x.region === e.region && x.id !== e.id).map(([, c]) => c.name);
  const countriesIn = (e) => all.filter(([x]) => x.region === e.region && x.id !== e.id).map(([x]) => x.name);
  for (const [e, c] of all) {
    yield mc({ id: `cap-${e.id}`, topic: 'capitals', base: 1, entity: e.id, fieldKey: 'government.capital',
      q: `What is the capital of ${nameIn(e)}?`, open: `What is the capital of ${nameIn(e)}?`,
      answer: c.name, wrong: capsIn(e), explain: `${c.name} is the capital of ${nameIn(e)}.`, obs: [c.obs] });
    yield mc({ id: `capr-${e.id}`, topic: 'capitals', base: 2, entity: e.id, fieldKey: 'government.capital',
      q: `${c.name} is the capital of which country?`, open: `${c.name} is the capital of which country?`,
      answer: e.name, wrong: countriesIn(e), explain: `${c.name} is the capital of ${nameIn(e)}.`, obs: [c.obs] });
  }
}

function* flags() {
  // Afghanistan: the flag used abroad differs from the one flown in the country since 2021.
  const alike = { netherlands: 'luxembourg', luxembourg: 'netherlands' };
  for (const e of sovereign()) {
    const m = getMedia(e.id).flag;
    if (!m || e.id === 'afghanistan') continue;
    yield mc({ id: `flag-${e.id}`, topic: 'flags', base: 2, entity: e.id, fieldKey: 'government.flag',
      q: 'Which country does this flag belong to?', open: 'Which country does this flag belong to?',
      answer: e.name, wrong: regionPool(e).filter((x) => getMedia(x.id).flag && x.id !== alike[e.id]).map((x) => x.name),
      explain: `This is the flag of ${nameIn(e)}.`, image: { kind: 'flag', src: m.path, alt: 'A national flag', width: m.width, height: m.height },
      extraCites: [mediaCite(m)], obs: [currentValue(e.id, 'government.flag')] });
  }
}

function* maps() {
  for (const e of sovereign()) {
    const m = getMedia(e.id).locator_map;
    if (!m) continue;
    yield mc({ id: `map-${e.id}`, topic: 'maps', base: 2, entity: e.id, fieldKey: 'geography.location',
      q: 'Which country is shaded dark on this map? Any neighboring countries are labeled.', open: 'Which country is shaded dark on this map?',
      answer: e.name, wrong: regionPool(e).map((x) => x.name),
      explain: `The map shows ${nameIn(e)}. The small world map in the corner shows where it is on Earth.`,
      image: { kind: 'map', src: `/teach/quiz/maps/${mapCode(e.id)}.svg`, thumb: `/teach/quiz/map-thumbs/${mapCode(e.id)}.jpg`, alt: 'Map of a mystery country, shaded dark, with its neighbors labeled', width: 800, height: 560 },
      extraCites: [mediaCite(m)], obs: [currentValue(e.id, 'geography.location')] });
  }
}

function* pictures() {
  // Places that straddle a border: the other country is not offered as a wrong answer.
  const shared = { zimbabwe: ['zambia'], bangladesh: ['india'], 'holy-see': ['italy'] };
  for (const e of sovereign()) {
    const m = getMedia(e.id).photo;
    if (!m?.caption || e.id === 'papua-new-guinea' /* a reef fish, not a place */ || norm(m.caption).includes(norm(e.name))) continue;
    yield mc({ id: `pic-${e.id}`, topic: 'pictures', base: 2, entity: e.id,
      q: `This photo shows: ${m.caption}. In which country was it taken?`, open: `This photo shows: ${m.caption}. In which country was it taken?`,
      answer: e.name, wrong: regionPool(e).filter((x) => !shared[e.id]?.includes(x.id)).map((x) => x.name), explain: `The photo was taken in ${nameIn(e)}.`,
      image: { kind: 'photo', src: `/teach/quiz/photos/${photoCode(e.id)}.jpg`, alt: 'A photo of a place', width: 400, height: Math.round(400 * (m.height / m.width)), credit: `${m.creator}, ${m.license_name}` },
      extraCites: [mediaCite(m)] });
  }
}

function* regions() {
  // Regions that can also be right for a country are never offered as wrong answers.
  const overlaps = {
    Asia: ['Southeast Asia', 'Middle East'], 'Southeast Asia': ['Asia', 'Oceania'], 'Middle East': ['Asia'], Oceania: ['Southeast Asia'],
    'North America': ['Central America and the Caribbean'], 'Central America and the Caribbean': ['North America'],
  };
  const also = { Europe: ['armenia', 'azerbaijan', 'georgia', 'kazakhstan', 'cyprus', 'turkey'], Asia: ['egypt'], 'South America': ['trinidad-and-tobago', 'panama'], 'Middle East': ['egypt', 'libya', 'sudan', 'algeria', 'tunisia', 'morocco'], 'Central America and the Caribbean': ['guyana', 'suriname', 'colombia', 'venezuela'] };
  for (const e of sovereign()) {
    const r = regionOf(e.id);
    // The Factbook puts Russia on its Asia map and Taiwan on its Southeast Asia map; most books do not.
    if (!r || e.id === 'russia' || e.id === 'taiwan') continue;
    const overlap = [...(overlaps[r.name] ?? []), ...Object.keys(also).filter((k) => also[k].includes(e.id))];
    yield mc({ id: `reg-${e.id}`, topic: 'regions', base: 1, entity: e.id, fieldKey: 'geography.map_references',
      q: `In which world region is ${nameIn(e)}?`, open: `In which world region is ${nameIn(e)}?`,
      answer: r.name, wrong: FACTBOOK_REGIONS.filter((x) => x !== r.name && !overlap.includes(x)),
      explain: `The CIA World Factbook places ${nameIn(e)} on its ${r.name} map.`, obs: [r.obs] });
  }
}

function* borders() {
  for (const e of sovereign()) {
    const n = neighborsOf(e.id);
    if (n.ids.length) {
      const r = rng(`bor-${e.id}`);
      // Tiny Hans Island is a trick answer, so Denmark and Canada are never the answer for each other.
      const askable = n.ids.filter((x) => !(['denmark', 'canada'].includes(x) && ['denmark', 'canada'].includes(e.id)));
      const ans = byId().get(askable[Math.floor(r() * askable.length)]);
      const others = regionPool(e).filter((x) => !n.ids.includes(x.id) && !arguableBorder(e.id, x.id));
      yield mc({ id: `bor-${e.id}`, topic: 'borders', base: 2, entity: e.id, fieldKey: 'geography.land_boundaries',
        q: `Which of these countries shares a land border with ${nameIn(e)}?`,
        answer: ans.name, wrong: others.map((x) => x.name),
        explain: `${NameIn(e)}'s land neighbors: ${n.ids.map((x) => byId().get(x).name).join(', ')}.${n.note}`, obs: [n.obs] });
      if (n.ids.length >= 3) {
        const pick = shuffle(n.ids, r).slice(0, 3).map((x) => byId().get(x).name);
        const out = others[Math.floor(r() * others.length)];
        if (out) {
          const q = mc({ id: `borx-${e.id}`, topic: 'borders', base: 3, entity: e.id, fieldKey: 'geography.land_boundaries',
            q: `Which of these countries does NOT share a land border with ${nameIn(e)}?`,
            answer: out.name, wrong: pick, explain: `${NameIn(out)} does not border ${nameIn(e)}. ${NameIn(e)}'s land neighbors: ${n.ids.map((x) => byId().get(x).name).join(', ')}.${n.note}`, obs: [n.obs] });
          if (q) { q.levels = ['high']; yield q; }
        }
      }
    }
    const c = coastOf(e.id);
    if (c?.landlocked) {
      const coastal = regionPool(e).filter((x) => coastOf(x.id) && !coastOf(x.id).landlocked);
      const wrong = shuffle(coastal, rng(`ll-${e.id}`)).slice(0, 3);
      yield mc({ id: `ll-${e.id}`, topic: 'borders', base: 2, entity: e.id, fieldKey: 'geography.coastline',
        q: 'Which of these countries is landlocked, with no coastline on the ocean or sea?',
        answer: e.name, wrong: wrong.map((x) => x.name),
        explain: `${NameIn(e)} is landlocked. ${listJoin(wrong.map((x, i) => (i ? nameIn(x) : NameIn(x))))} all have coastlines.`,
        obs: [c.obs, ...wrong.map((x) => coastOf(x.id).obs)] });
    }
  }
}

function* landforms() {
  const all = sovereign().map((e) => [e, highPointOf(e.id)]).filter(([, h]) => h);
  for (const [e, h] of all) {
    const wrong = all.filter(([x, hx]) => x.region === e.region && x.id !== e.id && hx.name !== h.name).map(([, hx]) => hx.name);
    yield mc({ id: `mtn-${e.id}`, topic: 'landforms', base: 2, entity: e.id, fieldKey: 'geography.elevation',
      q: `What is the highest point in ${nameIn(e)}?`, open: `What is the highest point in ${nameIn(e)}?`,
      answer: h.name, wrong, explain: `${h.name} (${h.height} m) is the highest point in ${nameIn(e)}.`, obs: [h.obs] });
  }
}

// "Which of these has the most/least ...?" sets: the anchor wins by a clear margin over
// three countries from the same region.
function* compare({ topic, key, prefix, q, most = true, margin = 1.15, every = 1, base = 2, levels, sensitive = false, sameYear = false, skip = [] }) {
  const f = getField(key);
  const rows = sovereign().map((e) => ({ e, obs: currentValue(e.id, key) })).filter((r) => r.obs?.value_num != null && r.obs.value_num > 0 && !skip.includes(r.e.id));
  rows.sort((a, b) => a.e.id.localeCompare(b.e.id));
  for (const [i, a] of rows.entries()) {
    if (i % every) continue;
    const v = a.obs.value_num;
    const ok = rows.filter((b) => b.e.region === a.e.region && b.e.id !== a.e.id && (!sameYear || b.obs.period === a.obs.period) && (most ? b.obs.value_num * margin <= v : b.obs.value_num >= v * margin));
    if (ok.length < 3) continue;
    const others = shuffle(ok, rng(`${prefix}-${a.e.id}`)).slice(0, 3);
    const set = [a, ...others];
    const item = mc({ id: `${prefix}-${a.e.id}`, topic, base, entity: a.e.id, fieldKey: key, sensitive,
      q: sameYear ? `In ${a.obs.period}, ${q[0].toLowerCase()}${q.slice(1)}` : q, answer: a.e.name, wrong: others.map((o) => o.e.name),
      explain: `${set.map((s) => `${NameIn(s.e)}: ${formatNum(s.obs, f).replace(/^1 (\w+)s$/, '1 $1').replace(/^1 time zones$/, '1 time zone')}`).join('; ')}.`, obs: set.map((s) => s.obs) });
    if (item) { if (levels) item.levels = levels; yield item; }
  }
}

function* size() {
  yield* compare({ topic: 'size', key: 'geography.area', prefix: 'area', q: 'Which of these countries has the largest total area?', margin: 1.2, every: 2, base: 1 });
  yield* compare({ topic: 'size', key: 'people.population', prefix: 'pop', q: 'Which of these countries has the most people?', margin: 1.2, every: 2, base: 1 });
  yield* compare({ topic: 'size', key: 'travel.time_zone_count', prefix: 'tz', q: 'Which of these countries uses the most time zones, counting its overseas territories?', margin: 2, base: 2, skip: ['china'] }); // China officially keeps one time zone; the tz database lists a second for Xinjiang
  yield* compare({ topic: 'size', key: 'derived.population_density', prefix: 'dens', q: 'Which of these countries is the most crowded, with the most people per square kilometer?', margin: 1.3, every: 3, base: 3, levels: ['high'] });
}

function* culture() {
  const langs = sovereign().map((e) => [e, officialLanguages(e.id)]).filter(([, l]) => l.langs.length);
  const langPool = [...new Set(langs.flatMap(([, l]) => l.langs))];
  for (const [e, l] of langs) {
    const r = rng(`lang-${e.id}`);
    const ans = l.langs[Math.floor(r() * l.langs.length)];
    const nearby = new Set(langs.filter(([x]) => x.region === e.region).flatMap(([, x]) => x.langs));
    const wrong = [...nearby, ...langPool].filter((x) => !x.split(/ or |\//).some((n) => norm(l.text).includes(norm(n))));
    const item = mc({ id: `lang-${e.id}`, topic: 'culture', base: 2, entity: e.id, fieldKey: 'people.languages',
      q: `Which of these is an official language of ${nameIn(e)}?`,
      answer: ans, wrong: [...new Set(wrong)].slice(0, 12), explain: l.partial ? `${ans} is an official language of ${nameIn(e)}.` : `Official language${l.langs.length > 1 ? 's' : ''} of ${nameIn(e)}: ${l.langs.join(', ')}.`, obs: [l.obs] });
    if (item) yield item;
  }
  const curs = sovereign().map((e) => [e, currencyOf(e.id)]).filter(([, c]) => c);
  for (const [e, c] of curs) {
    const wrong = [...curs.filter(([x]) => x.region === e.region && x.id !== e.id), ...curs].filter(([, x]) => !ALSO_USED[e.id]?.includes(x.code)).map(([, x]) => x.name).filter((n) => n !== c.name);
    yield mc({ id: `cur-${e.id}`, topic: 'culture', base: 2, entity: e.id, fieldKey: 'economy.exchange_rates',
      q: `Which currency is used in ${nameIn(e)}?`, open: `What is the currency of ${nameIn(e)}?`,
      answer: c.name, wrong: [...new Set(wrong)].slice(0, 12), explain: `${NameIn(e)} uses the ${c.name}.${c.note ?? ''}`, obs: [c.obs], extraCites: c.cites ?? [] });
  }
  const tlds = sovereign().map((e) => [e, tldOf(e.id)]).filter(([, t]) => t);
  for (const [e, t] of tlds) {
    yield mc({ id: `tld-${e.id}`, topic: 'culture', base: 3, entity: e.id, fieldKey: 'communications.internet_country_code',
      q: `Websites from ${nameIn(e)} often end in which internet country code?`, open: `Which internet country code do websites from ${nameIn(e)} use?`,
      answer: t.code, wrong: tlds.filter(([x]) => x.region === e.region && x.id !== e.id).map(([, x]) => x.code),
      explain: `${NameIn(e)}'s internet country code is ${t.code}.`, obs: [t.obs] });
  }
  const syms = sovereign().map((e) => [e, symbolOf(e.id)]).filter(([, s]) => s);
  for (const [e, s] of syms) {
    const wrong = syms.filter(([x, sx]) => x.id !== e.id && !norm(s.text).includes(norm(sx.name)) && !norm(sx.name).includes(norm(s.name))).map(([, sx]) => sx.name);
    yield mc({ id: `sym-${e.id}`, topic: 'culture', base: 2, entity: e.id, fieldKey: 'government.national_symbol_s',
      q: `Which of these is a national symbol of ${nameIn(e)}?`,
      answer: s.name, wrong: shuffle([...new Set(wrong)], rng(`symw-${e.id}`)).slice(0, 10), explain: `National symbols of ${nameIn(e)}: ${s.text}.`, obs: [s.obs] });
  }
}

const MIDDLE_GROUPS = ['european-union', 'african-union', 'asean', 'arab-league', 'commonwealth', 'g7', 'g20'];
const HIGH_GROUPS = ['oecd', 'opec', 'brics', 'gcc', 'sco', 'eaeu'];
function* groups() {
  const info = new Map(getGroups().map((g) => [g.slug, g]));
  for (const slug of [...MIDDLE_GROUPS, ...HIGH_GROUPS]) {
    const g = info.get(slug);
    const members = groupMembers(slug).filter((m) => m.entity.kind === 'sovereign');
    if (!g || members.length < 3) continue;
    const memberIds = new Set(members.map((m) => m.entity.id));
    const regionsOf = new Set(members.map((m) => m.entity.region));
    // Saudi Arabia was invited to BRICS and is sometimes listed as a member.
    const outside = sovereign().filter((e) => !memberIds.has(e.id) && !(slug === 'brics' && e.id === 'saudi-arabia'));
    const near = outside.filter((e) => regionsOf.has(e.region));
    const pool = near.length >= 6 ? near : outside;
    for (const m of shuffle(members, rng(`grp-${slug}`)).slice(0, 14)) {
      const item = mc({ id: `grp-${slug}-${m.entity.id}`, topic: 'groups', base: slug === 'european-union' || slug === 'african-union' ? 1 : 2, entity: m.entity.id, fieldKey: 'government.group_memberships',
        q: `Which of these countries is a member of ${['ASEAN', 'OPEC', 'BRICS'].includes(g.name) ? '' : 'the '}${g.name.replace(/^the /i, '')}?`,
        answer: m.entity.name, wrong: shuffle(pool, rng(`grpw-${slug}-${m.entity.id}`)).slice(0, 8).map((x) => x.name),
        explain: `${NameIn(m.entity)} is a member${m.since ? ` (since ${m.since.slice(0, 4)})` : ''}. The other three are not full members.`, obs: [m.obs] });
      if (item) { if (HIGH_GROUPS.includes(slug)) item.levels = ['high']; yield item; }
    }
  }
}

function* government() {
  for (const e of sovereign()) {
    const g = govOf(e.id);
    if (g) {
      yield mc({ id: `gov-${e.id}`, topic: 'government', base: 2, entity: e.id, fieldKey: 'government.government_type',
        q: `Which best describes the system of government of ${nameIn(e)}?`, open: `What type of government does ${nameIn(e)} have?`,
        answer: g.name, wrong: GOV_BUCKETS.map(([n]) => n).filter((n) => n !== g.name && !GOV_OVERLAP[g.name]?.includes(n)),
        explain: `${g.obs.source_id === 'cia-factbook-final' ? 'The CIA World Factbook describes' : 'The Diplomatica Factbook describes'} ${nameIn(e)} as: ${g.text}.`, obs: [g.obs] });
    }
    const ind = independenceOf(e.id);
    if (ind) {
      const froms = ['the United Kingdom', 'France', 'Spain', 'Portugal', 'the Soviet Union', 'the Netherlands', 'Belgium', 'Italy', 'the United States', 'Yugoslavia', 'Ethiopia', 'Pakistan', 'Malaysia', 'Sudan', 'Australia', 'New Zealand', 'Japan', 'Denmark', 'Sweden'];
      yield mc({ id: `ind-${e.id}`, topic: 'government', base: 2, entity: e.id, fieldKey: 'government.independence',
        q: `In ${ind.year}, ${nameIn(e)} became independent from which country?`, open: `${NameIn(e)} became independent in ${ind.year}. From which country?`,
        answer: ind.from, wrong: froms.filter((f) => f !== ind.from && !(e.id === 'morocco' && f === 'Spain')).slice(0, 8),
        explain: `${NameIn(e)} became independent from ${ind.from} on ${ind.date}.`, obs: [ind.obs] });
    }
  }
}

function* economy() {
  for (const e of sovereign()) {
    const p = topExportPartner(e.id);
    if (!p) continue;
    const ans = byId().get(p.id);
    yield mc({ id: `exp-${e.id}`, topic: 'economy', base: 3, entity: e.id, fieldKey: 'economy.exports_partners',
      q: `In ${p.year}, which country bought the largest share of ${nameIn(e)}'s exports?`, open: `Which country was the biggest buyer of ${nameIn(e)}'s exports in ${p.year}?`,
      answer: ans.name, wrong: PARTNER_POOL.filter((x) => !p.listed.has(x) && x !== e.id).map((x) => byId().get(x).name),
      explain: `${NameIn(ans)} took ${p.pct ? `${p.pct}%` : 'the largest share'} of ${nameIn(e)}'s exports in ${p.year}.`, obs: [p.obs] });
  }
  yield* compare({ topic: 'economy', key: 'economy.gdp_per_capita_ppp', prefix: 'gdppc', q: 'Which of these countries has the highest GDP per person (adjusted for prices, PPP)?', sameYear: true, margin: 1.25, every: 2, base: 3 });
  yield* compare({ topic: 'economy', key: 'economy.inflation_cpi', prefix: 'infl', q: 'Which of these countries had the highest inflation (rise in consumer prices)?', sameYear: true, margin: 1.6, every: 4, base: 3 });
  yield* compare({ topic: 'economy', key: 'environment.forest_area', prefix: 'forest', q: 'Which of these countries has the largest share of its land covered by forest?', margin: 1.3, every: 3, base: 2 });
}

function* people() {
  yield* compare({ topic: 'people', key: 'people.life_expectancy', prefix: 'life', q: 'In which of these countries do people live longest on average (life expectancy at birth)?', margin: 1.06, every: 2, base: 2 });
  yield* compare({ topic: 'people', key: 'people.median_age', prefix: 'age', q: 'Which of these countries has the youngest population (lowest median age)?', most: false, margin: 1.2, every: 2, base: 2 });
  yield* compare({ topic: 'people', key: 'people.urbanization', prefix: 'urb', q: 'Which of these countries has the largest share of its people living in cities?', margin: 1.2, every: 3, base: 2 });
  yield* compare({ topic: 'people', key: 'people.fertility_rate', prefix: 'fert', q: 'In which of these countries do women have the most children on average (fertility rate)?', skip: ['holy-see'], margin: 1.25, every: 3, base: 3 });
  for (const e of sovereign()) {
    const r = majorityReligion(e.id);
    if (!r) continue;
    yield mc({ id: `rel-${e.id}`, topic: 'people', base: 2, entity: e.id, fieldKey: 'people.religions',
      q: `According to the latest figures in the CIA World Factbook, most people in ${nameIn(e)} follow which religion?`,
      answer: r.name, wrong: RELIGION_GROUPS.map(([n]) => n).filter((n) => n !== r.name),
      explain: `${r.label}: ${r.pct}% of people in ${nameIn(e)}, per the Factbook's latest figures.`, obs: [r.obs] });
  }
}

function* defense() {
  const nato = getGroups().find((g) => g.slug === 'nato');
  if (nato) {
    const members = groupMembers('nato').filter((m) => m.entity.kind === 'sovereign');
    const ids = new Set(members.map((m) => m.entity.id));
    const pool = sovereign().filter((e) => !ids.has(e.id) && ['Europe', 'Middle East', 'Central Asia', 'North America'].includes(e.region));
    for (const m of members) {
      const item = mc({ id: `nato-${m.entity.id}`, topic: 'defense', base: 2, entity: m.entity.id, fieldKey: 'government.group_memberships', sensitive: true,
        q: 'Which of these countries is a member of NATO, the North Atlantic Treaty Organization?',
        answer: m.entity.name, wrong: shuffle(pool, rng(`natow-${m.entity.id}`)).slice(0, 8).map((x) => x.name),
        explain: `${NameIn(m.entity)} is a NATO member${m.since ? ` (since ${m.since.slice(0, 4)})` : ''}. The other three are not.`, obs: [m.obs] });
      if (item) yield item;
    }
  }
  const cons = sovereign().map((e) => [e, currentValue(e.id, 'military.conscription')]).filter(([, o]) => o?.value?.code);
  for (const [e, o] of cons.filter(([, o]) => o.value.code === 'C')) {
    const vol = cons.filter(([x, ox]) => ox.value.code === 'V' && x.region === e.region && !['serbia', 'malaysia'].includes(x.id)); // Serbia restarts service in 2027; Malaysia has short compulsory training
    const pick = shuffle(vol, rng(`cons-${e.id}`)).slice(0, 3);
    const item = mc({ id: `cons-${e.id}`, topic: 'defense', base: 2, entity: e.id, fieldKey: 'military.conscription', sensitive: true,
      q: 'Which of these countries has compulsory military service (in many countries, for men only)?',
      answer: e.name, wrong: pick.map(([x]) => x.name),
      explain: `${NameIn(e)}: ${o.value.text.replace('Yes, c', 'c')}. ${pick.map(([x]) => x.name).join(', ')}: volunteers only.`, obs: [o, ...pick.map(([, ox]) => ox)] });
    if (item) yield item;
  }
  yield* compare({ topic: 'defense', key: 'military.expenditure_pct_gdp', prefix: 'milx', q: 'Which of these countries spent the largest share of its economy (GDP) on its military?', sameYear: true, skip: ['costa-rica', 'panama', 'iceland'], margin: 1.4, every: 3, base: 3, sensitive: true });
}

const GENERATORS = [capitals, flags, maps, pictures, regions, borders, landforms, size, culture, groups, government, economy, people, defense];

// The full bank: every question with the levels it belongs to.
const allQuestions = once(() => {
  const out = [];
  const ids = new Set();
  for (const gen of GENERATORS) {
    for (const q of gen()) {
      if (!q || ids.has(q.id)) continue;
      ids.add(q.id);
      q.levels = q.levels ?? getTopic(q.topic).levels;
      out.push(q);
    }
  }
  return out;
});

// Questions for a level, grouped in topic order, numbered like "M-CAP-012".
const bankCache = new Map();
export function questionBank(level) {
  if (bankCache.has(level)) return bankCache.get(level);
  const L = level === 'middle' ? 'M' : 'H';
  const bank = [];
  for (const t of topicsFor(level)) {
    const qs = allQuestions().filter((q) => q.topic === t.id && q.levels.includes(level))
      .sort((a, b) => a.difficulty - b.difficulty || hash(a.id) - hash(b.id));
    qs.forEach((q, i) => bank.push({ ...q, number: `${L}-${t.code}-${String(i + 1).padStart(3, '0')}`, letter: LETTERS[q.answer] }));
  }
  bankCache.set(level, bank);
  return bank;
}
export const bankByTopic = (level) => topicsFor(level).map((t) => ({ topic: t, questions: questionBank(level).filter((q) => q.topic === t.id) })).filter((g) => g.questions.length);

// Practice tests: each mixes topics; the first third are easier, the last third harder.
// Optional (sensitive) topics never appear in the numbered tests.
const testCache = new Map();
export function practiceTests(level) {
  if (testCache.has(level)) return testCache.get(level);
  const lv = quizLevel(level);
  const used = new Set();
  const topics = topicsFor(level).filter((t) => !t.sensitive);
  const weight = { capitals: 3, flags: 3, maps: 3, pictures: 2, borders: 2, landforms: 2, culture: 3, size: 2, regions: 1, groups: 2, government: 3, economy: 3, people: 3 };
  const cycle = topics.flatMap((t) => Array(weight[t.id] ?? 1).fill(t.id));
  const tests = [];
  for (let i = 0; i < lv.tests; i++) {
    const maxDiff = i < lv.tests / 3 ? 1 : i < (2 * lv.tests) / 3 ? 2 : 3;
    const minDiff = i < (2 * lv.tests) / 3 ? 1 : 2;
    const r = rng(`test-${level}-${i}`);
    const qs = [];
    let k = 0;
    const order = shuffle(cycle, r);
    while (qs.length < lv.perTest && k < order.length * 6) {
      const topic = order[k % order.length]; k++;
      const pool = questionBank(level).filter((q) => q.topic === topic && !used.has(q.id));
      const fit = pool.filter((q) => q.difficulty <= maxDiff && q.difficulty >= minDiff);
      const cand = fit.length ? fit : pool;
      if (!cand.length) continue;
      const q = cand[Math.floor(r() * cand.length)];
      used.add(q.id); qs.push(q);
    }
    tests.push({ n: i + 1, slug: `test-${i + 1}`, level, stage: ['Warm-up', 'Warm-up', 'Warm-up', 'Warm-up', 'Core', 'Core', 'Core', 'Core', 'Challenge', 'Challenge', 'Challenge', 'Challenge'][i] ?? 'Challenge', questions: shuffle(qs, r) });
  }
  testCache.set(level, tests);
  return tests;
}

// Question card decks: open questions (no options) with the answer on the back.
export const DECKS = [
  { id: 'capitals', name: 'Capital cities', topics: ['capitals'] },
  { id: 'flags', name: 'Flags', topics: ['flags'] },
  { id: 'maps', name: 'Mystery maps', topics: ['maps'] },
  { id: 'places', name: 'Places and landforms', topics: ['landforms', 'regions', 'pictures'] },
  { id: 'culture', name: 'Languages, money and symbols', topics: ['culture'] },
  { id: 'government', name: 'Government and trade', topics: ['government', 'economy'], level: 'high' },
];
const deckCache = new Map();
export function decks(level) {
  if (deckCache.has(level)) return deckCache.get(level);
  const lv = quizLevel(level);
  const out = DECKS.filter((d) => !d.level || d.level === level).map((d) => {
    const pool = questionBank(level).filter((q) => d.topics.includes(q.topic) && q.open);
    // Middle school decks start with better-known countries; high school decks mix.
    const sorted = level === 'middle' ? [...pool].sort((a, b) => a.difficulty - b.difficulty || hash(a.id) - hash(b.id)) : shuffle(pool, rng(`deck-${level}-${d.id}`));
    return { ...d, level, slug: `cards-${d.id}`, cards: sorted.slice(0, lv.deckSize) };
  }).filter((d) => d.cards.length >= 16);
  deckCache.set(level, out);
  return out;
}

// Plain data for the on-screen practice quiz and for reuse (CC BY 4.0).
export function bankJson(level) {
  return questionBank(level).map((q) => ({
    number: q.number, topic: q.topic, difficulty: q.difficulty, optional: q.sensitive || undefined,
    question: q.q, options: q.options, answer: q.answer, explain: q.explain,
    image: q.image ? { src: q.image.src, alt: q.image.alt, credit: q.image.credit } : undefined,
    page: q.page ?? undefined,
    sources: q.cites.map((c) => ({ source: c.source, period: c.period, license: c.license })),
  }));
}

// One short citation line for a question.
export const citeLine = (q) => q.cites.map((c) => `${c.source}${c.period ? `, ${c.period}` : ''} (${c.license})`).join('; ');

export const quizPdf = (level, slug) => `/teach/quiz/pdf/diplomatica-world-quiz-${level}-${slug}.pdf`;

// ---------------------------------------------------------------- study guide data

export const STUDY_REGIONS = ['North America', 'Central America and the Caribbean', 'South America', 'Europe', 'Africa', 'Middle East', 'Central Asia', 'South Asia', 'East and Southeast Asia', 'Australia and Oceania'];

// One study table per region: flag, capital, highest point, coast; high school adds
// government, independence and population. Each table lists its references.
export function regionTables(level) {
  return STUDY_REGIONS.map((region) => {
    const refs = [];
    const add = (c) => { if (!c) return null; const k = `${c.source}|${c.period}|${c.license}`; let i = refs.findIndex((r) => r.k === k); if (i < 0) { refs.push({ ...c, k }); i = refs.length - 1; } return i + 1; };
    const rows = sovereign().filter((e) => e.region === region).sort((a, b) => a.name.localeCompare(b.name)).map((e) => {
      const cap = capitalOf(e.id) ?? (() => { const o = currentValue(e.id, 'government.capital'); return o ? { name: strip(o.value_text ?? itemText(o, 'name')).split(';').map((x) => x.replace(/\(.*$/, '').trim()).join(' and '), obs: o } : null; })();
      const hp = highPointOf(e.id);
      const coast = coastOf(e.id);
      const flag = getMedia(e.id).flag;
      const row = { e, flag, capital: cap?.name ?? '', capRef: cap && add(citeOf(cap.obs)), high: hp ? `${hp.name} (${hp.height} m)` : '', highRef: hp && add(citeOf(hp.obs)), landlocked: coast?.landlocked, coastRef: coast && add(citeOf(coast.obs)) };
      if (level === 'high') {
        const g = govOf(e.id); const ind = independenceOf(e.id); const pop = currentValue(e.id, 'people.population');
        Object.assign(row, { gov: g?.name ?? '', govRef: g && add(citeOf(g.obs)), indep: ind ? `${ind.year} (from ${ind.from})` : '', indRef: ind && add(citeOf(ind.obs)), pop: pop?.value_num ? (pop.value_num < 1e6 ? `${Math.round(pop.value_num / 1000).toLocaleString('en-US')} thousand` : `${(pop.value_num / 1e6).toFixed(pop.value_num < 1e7 ? 1 : 0)} million`) : '', popRef: pop && add(citeOf(pop)) });
      }
      return row;
    });
    if (rows.some((r) => r.flag)) add(mediaCite(rows.find((r) => r.flag).flag));
    return { region, rows, refs };
  });
}

// Top ten sovereign states for a field, with references.
export function topTen(key, { lowest = false } = {}) {
  const f = getField(key);
  const rows = sovereign().map((e) => ({ e, obs: currentValue(e.id, key) })).filter((r) => r.obs?.value_num != null)
    .sort((a, b) => (lowest ? a.obs.value_num - b.obs.value_num : b.obs.value_num - a.obs.value_num)).slice(0, 10);
  return { label: f?.label ?? key, rows: rows.map((r) => ({ e: r.e, text: formatNum(r.obs, f) })), refs: dedupeCites(rows.map((r) => citeOf(r.obs))) };
}

// Landlocked countries, by region.
export function landlockedList() {
  const rows = sovereign().filter((e) => coastOf(e.id)?.landlocked).sort((a, b) => a.name.localeCompare(b.name));
  return { rows, refs: dedupeCites(rows.map((e) => citeOf(coastOf(e.id).obs))) };
}

// "Check yourself" questions for a region: open questions from the bank, answers at the back.
export function checkYourself(level, region, n = 6) {
  const ids = new Set(sovereign().filter((e) => e.region === region).map((e) => e.id));
  const pool = questionBank(level).filter((q) => q.open && ids.has(q.entity) && ['capitals', 'landforms', 'culture', 'regions'].includes(q.topic) && q.difficulty <= (level === 'middle' ? 2 : 3));
  return shuffle(pool, rng(`check-${level}-${region}`)).slice(0, n);
}
