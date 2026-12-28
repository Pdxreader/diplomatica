// Plain-language answers to the questions people most often ask about a country.
// Shown on the country page, marked up as FAQPage and repeated in the Markdown copy,
// so search snippets and AI assistants can quote one sentence with its year and source.

import { nameCase } from './display.js';
import { noPopulation, noCapital } from './place-notes.js';
import { currentValues, getField, getSources, formatNum, rankOf, nameIn, NameIn, possessive } from './data.js';

const strip = (s) => (s ?? '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
export function firstText(v) {
  if (v == null) return '';
  if (typeof v !== 'object') return String(v);
  if (v.text) return strip(v.text);
  const it = v.items?.find((i) => i.text);
  return it ? strip(it.text) : '';
}
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// "(2025, U.S. Census Bureau)": the period plus the publisher, unless it is the Factbook.
function stamp(obs) {
  if (!obs) return '';
  const src = getSources().get(obs.source_id);
  const who = src && src.id !== 'cia-factbook-final' ? (src.publisher.length > 40 ? src.short_name ?? src.publisher : src.publisher) : null;
  const when = obs.period ? String(obs.period).replace(/^(\d{4})-(\d{2})$/, (_, y, m) => `${new Date(Date.UTC(+y, +m - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })} ${y}`) : null;
  const parts = [when, who].filter(Boolean);
  return parts.length ? ` (${parts.join(', ')})` : '';
}

// The currency name, from a curated field or the Factbook's "X per US dollar" line.
function currency(e, v) {
  const c = firstText(v.get('economy.currency')?.value);
  if (c) return /^the /i.test(c) ? c : `the ${c}`;
  if (e.iso3 === 'USA') return 'the US dollar (USD)';
  const x = v.get('economy.exchange_rates')?.value;
  const t = x?.items?.find((i) => /^currency$/i.test(i.label))?.text ?? x?.text ?? '';
  const m = strip(t).match(/^([^:]{2,60}?) per US dollar/);
  return m ? m[1].trim() : '';
}

// Topic groups for the questions, in page order.
export const TOPICS = [
  { id: 'basics', title: 'Basics' },
  { id: 'travel', title: 'Time, holidays and travel' },
  { id: 'people', title: 'People and society' },
  { id: 'economy', title: 'Economy' },
  { id: 'government', title: 'Government' },
  { id: 'geography', title: 'Geography' },
];

// Land neighbours named in the Factbook's "border countries" line, as entities.
// Names are compared without accents, and the Factbook's short or old names are mapped.
const plainName = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").toLowerCase().trim();
const BORDER_NAMES = {
  us: 'united-states', uk: 'united-kingdom', uae: 'united-arab-emirates', 'czech republic': 'czechia', macedonia: 'north-macedonia',
  'french guiana': 'france', // an overseas department of France
};
export function borderCountries(e, entities) {
  const t = firstText(currentValues(e.id).get('geography.land_boundaries')?.value?.items?.find((i) => /border countries/i.test(i.label)) ?? null);
  if (!t) return [];
  const byName = new Map(entities.map((x) => [plainName(x.name), x]));
  const byId = new Map(entities.map((x) => [x.id, x]));
  const find = (raw) => {
    const name = plainName(raw.replace(/\([^)]*\)/g, '').replace(/[\d,.]+\s*km.*$/, ''));
    return byName.get(name) ?? byName.get(`the ${name}`) ?? byId.get(BORDER_NAMES[name]);
  };
  const out = [];
  // Entries are split at semicolons, or at a comma after a length ("Niger 838 km, Senegal 489 km").
  for (const part of t.split(/;|(?<=\bkm),/)) {
    const whole = find(part);
    for (const hit of whole ? [whole] : part.split(/\band\b/).map(find)) if (hit && hit.id !== e.id && !out.includes(hit)) out.push(hit);
  }
  return out;
}

// "a, b and c"
const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
// First n entries of a Factbook list ("A 48%, B 46%, C 1% (2021 est.)"), without the trailing year.
// Bare "other" and "unspecified" entries are dropped; long notes in parentheses are cut.
// With bySize, entries are ordered by their percentage, largest first.
const topOf = (text, n, bySize = false) => {
  const body = text.replace(/;\s*note\b.*$/i, '').replace(/\s*\((?:19|20)\d\d(?: est\.?)?\)\s*$/, '');
  let parts = body.split(/,\s(?![^(]*\))/).map((x) => x.replace(/\s*\([^)]{30,}\)/g, '').replace(/^and\s+/, '').trim())
    .filter((x) => x && !/^(other|unspecified|none specified|don't know)\b(?!\s+[a-z])/i.test(x));
  if (bySize) parts = parts.map((x, i) => ({ x, i, p: parseFloat(x.match(/([\d.]+)%/)?.[1] ?? '-1') })).sort((a, b) => b.p - a.p || a.i - b.i).map((r) => r.x);
  return parts.slice(0, n);
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// ", about 83.5 million (8.3 crore)": the rounded figure people search for, in millions
// and in crore (Indian English), for populations of a million or more.
const roughPopulation = (n) => {
  if (!(n >= 1e6)) return '';
  const big = new Intl.NumberFormat('en-US', { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }).format(n);
  const crore = n >= 1e7 ? ` (${new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 }).format(n / 1e7)} crore)` : '';
  return `, about ${big}${crore}`;
};
const fmtMillions = (m) => (m >= 1 ? `${(+m).toFixed(1).replace(/\.0$/, '')} million` : `${Math.round(m * 1000).toLocaleString('en-US')} thousand`);

// Questions people ask about a country, each answered in one or two sentences
// from the page's own cited values. `obs` is the value the answer quotes, so the
// page can show its numbered source; `topic` groups the questions on the page.
export function quickAnswers(e, entities = []) {
  const v = currentValues(e.id);
  const the = nameIn(e), The = NameIn(e);
  const num = (k) => { const o = v.get(k); return o?.value_num != null ? { o, t: formatNum(o, getField(k)) } : null; };
  const rk = (k) => (e.kind === 'sovereign' && getField(k)?.rankable ? rankOf(e.id, k) : null);
  const rankNote = (k, what) => { const r = rk(k); return r ? ` That ranks ${ordinal(r.rank)} of ${r.of} countries by ${what}.` : ''; };
  const txt = (k) => firstText(v.get(k)?.value);
  const out = [];
  const add = (topic, key, q, a, obs = v.get(key)) => { if (a) out.push({ topic, key, q, a, obs: obs ?? null }); };
  // The world and the oceans get only the basic questions; the rest read as country questions.
  const place = !['world', 'ocean'].includes(e.kind);
  // Factbook text that splits into labelled parts ("metropolitan France: ...") is left to the full field.
  const plain = (t, max = 200) => t && t.length <= max && !/^[^,;]{3,40}: /.test(t);

  // Basics
  const pop = num('people.population');
  if (pop) add('basics', 'people.population', `What is the population of ${the}?`, `The population of ${the} is ${pop.t}${stamp(pop.o)}${roughPopulation(pop.o.value_num)}.${rankNote('people.population', 'population')}`);
  const nobody = !pop && noPopulation(e);
  if (nobody) add('basics', 'people.population', `What is the population of ${the}?`, [
    nobody.uninhabited ? `${The} is uninhabited.` : `${The} has no permanent inhabitants.`,
    nobody.summer ? `Staff at research stations number about ${nobody.summer.toLocaleString('en-US')} in summer and ${nobody.winter.toLocaleString('en-US')} in winter.` : '',
    nobody.note ? `Note: ${nobody.note.replace(/\.$/, '')}.` : '',
  ].filter(Boolean).join(' '), nobody.obs);
  const noCap = noCapital(e);
  if (e.capital && !noCap) add('basics', 'government.capital', `What is the capital of ${the}?`, `The capital of ${the} is ${e.capital.replace(/\.$/, '')}.`, v.get('government.capital'));
  if (noCap) add('basics', 'government.capital', `What is the capital of ${the}?`, noCap.from
    ? `${The} has no capital of its own. It is administered from ${noCap.from}.`
    : `${The} has no official capital.${noCap.rotating ? ' The seat of government rotates among its atolls, moving with the head of government.' : ''}${noCap.offices ? ` Its government offices are in ${noCap.offices}.` : ''}`, noCap.obs);

  const leaders = v.get('government.leaders')?.value?.items;
  const exec = v.get('government.executive_branch')?.value?.items;
  if (leaders?.[0]) {
    const role = leaders[0].label.replace(/\s*\(.*\)$/, '').replace(/^Head of state$/i, 'head of state');
    const asOf = stamp({ ...v.get('government.leaders'), source_id: 'cia-factbook-final' }).replace(/^ \(|\)$/g, '');
    const line = (it, r) => `${/ of (the )?[A-Z]/.test(r) ? r : `${lc(r)} of ${the}`} ${/^(co-|captains )/i.test(r) && / and /.test(it.text) ? 'are' : 'is'} ${strip(it.text).replace(/, since /, ', in office since ')}`;
    // When the head of state and head of government differ, name both (a monarch and a prime minister).
    const gov = !/head of government/i.test(leaders[0].label) && leaders.slice(1).find((i) => /head of government/i.test(i.label));
    add('basics', 'government.leaders', `Who leads ${the}?`, `${asOf ? `As of ${asOf}, the` : 'The'} ${line(leaders[0], role)}.${gov ? ` The ${line(gov, gov.label.replace(/\s*\(.*\)$/, ''))}.` : ''}`);
  } else {
    const head = exec?.find((i) => /chief of state/i.test(i.label))?.text;
    if (head && place) add('basics', 'government.executive_branch', `Who leads ${the}?`, `The chief of state of ${the} is ${nameCase(strip(head).replace(/;.*$/, '').replace(/\s*\(since/, ', in office since').replace(/\)$/, ''))}${v.get('government.executive_branch')?.period ? ` (as of ${v.get('government.executive_branch').period})` : ''}.`);
  }

  const area = num('geography.area');
  if (area) add('basics', 'geography.area', `How big is ${the}?`, `${The} has a total area of ${area.t}.${rankNote('geography.area', 'area')}`);

  const lang = txt('people.languages');
  if (lang && place && !/;/.test(lang.replace(/;\s*note\b.*$/i, ''))) add('basics', 'people.languages', `What language is spoken in ${the}?`, `The main languages of ${the} are ${joinAnd(topOf(lang, 5))}${stamp(v.get('people.languages'))}.`);
  const cur = currency(e, v);
  if (cur) add('basics', v.get('economy.currency') ? 'economy.currency' : 'economy.exchange_rates', `What currency does ${the} use?`, `${The} uses ${cur}.`);

  if (!place) return out;

  // Time, holidays and travel
  travelAnswers(e, v, add);
  const earn = num('economy.average_monthly_earnings_usd'), earnPpp = num('economy.average_monthly_earnings_ppp');
  if (earn) add('economy', 'economy.average_monthly_earnings_usd', `What is the average salary in ${the}?`, `Employees in ${the} earn on average ${earn.t}${stamp(earn.o)}.${earnPpp ? ` Adjusted for local prices that is ${earnPpp.t}.` : ''}${rankNote('economy.average_monthly_earnings_usd', 'average earnings')}`);
  const minw = num('economy.minimum_wage_monthly_usd');
  if (minw) add('economy', 'economy.minimum_wage_monthly_usd', `What is the minimum wage in ${the}?`, `The minimum wage in ${the} is about ${minw.t}${stamp(minw.o)}.`);
  const hours = num('people.average_weekly_hours');
  if (hours) add('economy', 'people.average_weekly_hours', `How many hours a week do people work in ${the}?`, `Employed people in ${the} work on average ${hours.t}${stamp(hours.o)}.${rankNote('people.average_weekly_hours', 'hours worked')}`);

  // People and society
  const growth = num('people.population_growth');
  if (growth) {
    const g = growth.o.value_num;
    add('people', 'people.population_growth', `Is the population of ${the} growing or shrinking?`,
      g === 0 ? `The population of ${the} is roughly stable${stamp(growth.o)}.`
        : `The population of ${the} is ${g > 0 ? 'growing' : 'shrinking'} by ${Math.abs(g)}% a year${stamp(growth.o)}.`);
  }
  const urban = txt('people.major_urban_areas_population');
  const um = urban.match(/^([\d.]+) million ([^,(]+?)(?:\s*\(capital\))?(?:,|\s\(|$)/) ?? urban.match(/^([\d,]+) ([^,(]+?)(?:\s*\(capital\))?(?:,|\s\(|$)/);
  if (um) {
    const n = um[0].includes('million') ? fmtMillions(+um[1]) : um[1];
    const city = nameCase(um[2].trim());
    const isCap = /^[^,]*\(capital\)/.test(urban);
    add('people', 'people.major_urban_areas_population', `What is the largest city in ${the}?`, `The largest urban area in ${the} is ${city}${isCap ? ', the capital,' : ','} with about ${n} people${stamp(v.get('people.major_urban_areas_population'))}.`);
  }
  const density = num('derived.population_density');
  if (density && density.o.value_num >= 1) add('people', 'derived.population_density', `How densely populated is ${the}?`, `${The} has ${density.t}${stamp(density.o)}.${rankNote('derived.population_density', 'population density')}`);
  const age = num('people.median_age');
  if (age) add('people', 'people.median_age', `What is the median age in ${the}?`, `The median age in ${the} is ${age.t}${stamp(age.o)}.${rankNote('people.median_age', 'median age')}`);
  const life = num('people.life_expectancy');
  if (life) add('people', 'people.life_expectancy', `What is the life expectancy in ${the}?`, `Life expectancy at birth in ${the} is ${life.t}${stamp(life.o)}.${rankNote('people.life_expectancy', 'life expectancy')}`);
  const fert = num('people.fertility_rate');
  if (fert) add('people', 'people.fertility_rate', `What is the fertility rate in ${the}?`, `The fertility rate in ${the} is ${fert.t}${stamp(fert.o)}.`);
  const rel = txt('people.religions');
  const relTop = rel && /\d%/.test(rel) ? topOf(rel, 3, true) : [];
  if (relTop.length) add('people', 'people.religions', `What is the main religion in ${the}?`, `The largest religious ${relTop.length > 1 ? 'groups' : 'group'} in ${the} ${relTop.length > 1 ? 'are' : 'is'} ${joinAnd(relTop)}${stamp(v.get('people.religions'))}.`);
  const eth = txt('people.ethnic_groups');
  const ethTop = eth && /\d%/.test(eth) ? topOf(eth, 3, true) : [];
  if (ethTop.length) add('people', 'people.ethnic_groups', `What are the main ethnic groups in ${the}?`, `The largest ethnic ${ethTop.length > 1 ? 'groups' : 'group'} in ${the} ${ethTop.length > 1 ? 'are' : 'is'} ${joinAnd(ethTop)}${stamp(v.get('people.ethnic_groups'))}.`);
  const net = num('communications.internet_users');
  if (net) add('people', 'communications.internet_users', `How many people use the internet in ${the}?`, `${net.t} of people in ${the} use the internet${stamp(net.o)}.`);

  // Economy
  const nom = num('economy.gdp_nominal'), ppp = num('economy.gdp_ppp');
  if (nom || ppp) {
    const lead = nom ?? ppp;
    const k = nom ? 'economy.gdp_nominal' : 'economy.gdp_ppp';
    const kind = nom ? 'in current dollars' : 'at purchasing power parity';
    const extra = nom && ppp ? ` At purchasing power parity it is ${ppp.t}${stamp(ppp.o)}.` : '';
    add('economy', k, `What is the GDP of ${the}?`, `${possessive(The)} GDP ${kind} is ${lead.t}${stamp(lead.o)}.${rankNote(k, 'GDP')}${extra}`);
  }
  const pc = num('economy.gdp_per_capita_nominal') ?? num('economy.gdp_per_capita_ppp');
  if (pc) {
    const k = v.get('economy.gdp_per_capita_nominal')?.value_num != null ? 'economy.gdp_per_capita_nominal' : 'economy.gdp_per_capita_ppp';
    add('economy', k, `What is the GDP per person in ${the}?`, `GDP per person ${k.endsWith('nominal') ? 'in current dollars' : '(PPP)'} in ${the} is ${pc.t}${stamp(pc.o)}.${rankNote(k, 'GDP per person')}`);
  }
  const gr = num('economy.gdp_growth_real');
  if (gr) add('economy', 'economy.gdp_growth_real', `How fast is the economy of ${the} growing?`, gr.o.value_num < 0
    ? `${possessive(The)} economy shrank by ${Math.abs(gr.o.value_num)}% in real terms${stamp(gr.o)}.`
    : `${possessive(The)} economy grew by ${gr.t} in real terms${stamp(gr.o)}.`);
  const un = num('economy.unemployment_rate');
  if (un) add('economy', 'economy.unemployment_rate', `What is the unemployment rate in ${the}?`, `The unemployment rate in ${the} is ${un.t}${stamp(un.o)}.`);
  const inf = num('economy.inflation_cpi');
  if (inf) {
    const monthly = /^\d{4}-\d{2}$/.test(inf.o.period ?? '');
    const when = stamp({ ...inf.o, source_id: 'cia-factbook-final' }).replace(/^ \(|\)$/g, '');
    const src = getSources().get(inf.o.source_id);
    const who = src && src.id !== 'cia-factbook-final' ? ` (${src.publisher})` : '';
    add('economy', 'economy.inflation_cpi', `What is the inflation rate in ${the}?`, `Consumer prices in ${the} rose ${inf.t}${when ? (monthly ? ` over the 12 months to ${when}` : ` in ${when}`) : ''}${who}.`);
  }
  const pov = num('economy.poverty_rate');
  if (pov && pov.o.value_num > 0) add('economy', 'economy.poverty_rate', `What share of people in ${the} live in poverty?`, `${pov.t} of people in ${the} live below the national poverty line${stamp(pov.o)}.`);
  const debt = num('economy.public_debt');
  if (debt) add('economy', 'economy.public_debt', `How big is the public debt of ${the}?`, `${possessive(The)} public debt is ${debt.t}${stamp(debt.o)}.`);
  const exp = txt('economy.exports_commodities');
  if (exp) add('economy', 'economy.exports_commodities', `What does ${the} export?`, `${possessive(The)} main exports are ${joinAnd(topOf(exp, 5))}${stamp(v.get('economy.exports_commodities'))}.`);
  const xp = txt('economy.exports_partners'), mp = txt('economy.imports_partners');
  if (xp || mp) {
    const bits = [xp && `${possessive(the)} largest export markets are ${joinAnd(topOf(xp, 3))}`, mp && `its largest sources of imports are ${joinAnd(topOf(mp, 3))}`].filter(Boolean);
    add('economy', xp ? 'economy.exports_partners' : 'economy.imports_partners', `Who are the main trading partners of ${the}?`, `${cap(bits.join(', and '))}${stamp(v.get(xp ? 'economy.exports_partners' : 'economy.imports_partners'))}.`);
  }

  // Government
  const gov = txt('government.government_type');
  if (plain(gov, 90)) add('government', 'government.government_type', `What type of government does ${the} have?`, `${The} is ${/^[aeiou]/i.test(gov) ? 'an' : 'a'} ${lc(gov).replace(/\.$/, '')}.`);
  const ind = txt('government.independence');
  const im = ind.match(/^(\d{1,2} \w+ \d{4}) \(from ([^)]+)\)/);
  const id2 = ind.match(/^(\d{1,2} \w+ \d{4}) \(declared independence from ([^)]+)\)/);
  if (im && im[2].length <= 50) add('government', 'government.independence', `When did ${the} become independent?`, `${The} became independent from ${im[2].replace(/^the /i, 'the ')} on ${im[1]}.`);
  else if (id2 && id2[2].length <= 50) add('government', 'government.independence', `When did ${the} become independent?`, `${The} declared independence from ${id2[2]} on ${id2[1]}.`);
  const hol = txt('government.national_holiday');
  const hm = hol.match(/^(.+?), (\d{1,2} \w+)(?: \(\d{4}\))?$/);
  if (hm && !/;/.test(hol)) add('government', 'government.national_holiday', `What is the national holiday of ${the}?`, `${possessive(The)} national holiday is ${nameCase(hm[1])}, on ${hm[2]}.`);
  const mil = num('military.expenditures');
  if (mil) add('government', 'military.expenditures', `How much does ${the} spend on its military?`, `${The} spends ${mil.t} on its military${stamp(mil.o)}.${rankNote('military.expenditures', 'military spending as a share of GDP')}`);

  // Geography
  const borders = entities.length ? borderCountries(e, entities) : [];
  const lb = v.get('geography.land_boundaries');
  if (borders.length) add('geography', 'geography.land_boundaries', `What countries border ${the}?`, `${The} shares land borders with ${borders.length === 1 ? '' : `${borders.length} countries: `}${joinAnd(borders.map(nameIn))}.`);
  else if (lb && /^0 km$/.test(firstText(lb.value))) add('geography', 'geography.land_boundaries', `What countries border ${the}?`, `${The} has no land borders with other countries.`);
  const loc = txt('geography.location');
  if (plain(loc)) add('geography', 'geography.location', `Where is ${the}?`, `${The} is in ${loc.replace(/\.$/, '')}.`);
  const hi = v.get('geography.elevation')?.value?.items?.find((i) => /highest point/i.test(i.label))?.text;
  const hpm = hi && strip(hi).match(/^(.+?)\s+([\d,]+ m)\b/);
  if (hpm) add('geography', 'geography.elevation', `What is the highest point in ${the}?`, `The highest point in ${the} is ${hpm[1].replace(/;$/, '')}, at ${hpm[2]}.`);
  const cl = txt('geography.climate');
  if (plain(cl)) add('geography', 'geography.climate', `What is the climate of ${the} like?`, `${cap(possessive(the))} climate: ${cl.replace(/\.$/, '')}.`);
  const res = txt('geography.natural_resources');
  if (plain(res, 400) && !/^none/i.test(res)) add('geography', 'geography.natural_resources', `What natural resources does ${the} have?`, `${possessive(The)} natural resources include ${joinAnd(topOf(res, 6))}.`);
  return out;
}

// Time zone, daylight saving, weekend and public holiday questions (datasets/iana-tz, datasets/public-holidays).
function travelAnswers(e, v, add) {
  const the = nameIn(e), The = NameIn(e);
  const zones = v.get('travel.time_zones'), count = v.get('travel.time_zone_count'), off = v.get('travel.utc_offset');
  const capZone = firstText(v.get('travel.capital_time_zone')?.value);
  const dst = firstText(v.get('travel.daylight_saving')?.value);
  const noDst = /^No\b/.test(dst);
  if (off && count?.value_num === 1) {
    add('travel', 'travel.utc_offset', `What time zone is ${the} in?`, `${The} is on ${firstText(off.value)}${capZone ? ` (IANA zone ${capZone})` : ''}${noDst ? ' all year, with no daylight saving time' : ', moving one hour ahead in summer'}.`, off);
  } else if (off && count?.value_num > 1) {
    add('travel', 'travel.time_zone_count', `How many time zones does ${the} have?`, `${The} has ${count.value_num} time zones, from ${firstText(off.value).replace(' to ', ' to ')}.${capZone ? ` The capital uses ${capZone.replace(/_/g, ' ')} time.` : ''}`, count);
  }
  if (dst && !(noDst && count?.value_num === 1)) add('travel', 'travel.daylight_saving', `Does ${the} use daylight saving time?`, dst);
  const wk = firstText(v.get('travel.weekend_days')?.value);
  if (wk && wk !== 'Saturday and Sunday') add('travel', 'travel.weekend_days', `What days are the weekend in ${the}?`, `The weekend in ${the} is ${wk}.`);
  const hc = v.get('travel.public_holiday_count');
  const hl = v.get('travel.public_holidays');
  if (hc?.value_num && hl) {
    const first = hl.value?.list?.[0];
    const region = (hl.note ?? '').match(/^Holidays in ([^.;]+)\./)?.[1];
    add('travel', 'travel.public_holidays', `How many public holidays does ${the} have in ${hc.period}?`, `${The} has ${hc.value_num} public holidays in ${hc.period}${region ? ` in ${region}` : ''}${first ? `, starting with ${first.split(': ')[1]} on ${first.split(' (')[0]}` : ''}${stamp(hc).replace(/^ \(\d{4}, /, ' (')}.`, hl);
  }
  const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const us = v.get('travel.us_advisory_level');
  if (us?.value_num) {
    // Long lists of reasons are left to the full field; the answer keeps the level.
    const lvl = firstText(us.value);
    const usText = lvl.length > 150 ? lvl.replace(/\s*\(due to .*\)$/, '') : lvl;
    add('travel', 'travel.us_advisory_level', `Is it safe to travel to ${the}?`, `The US State Department rates ${the} at ${usText}, in advice updated on ${day(us.period)}.${us.value_num > 1 ? ' Some areas may carry a higher level than the country as a whole.' : ''}`, us);
  }
  const uk = v.get('travel.uk_fcdo_advice');
  if (uk) {
    const t = firstText(uk.value);
    add('travel', 'travel.uk_fcdo_advice', `What is the UK travel advice for ${the}?`, uk.value_num
      ? `${t.replace(/^The FCDO/, 'The UK Foreign Office (FCDO)').replace(/the country/, the)} The advice was last updated on ${day(uk.period)}.`
      : `The UK Foreign Office (FCDO) does not advise against travel to ${the}, but it publishes advice on local laws, entry requirements and risks, last updated on ${day(uk.period)}.`, uk);
  }
}
