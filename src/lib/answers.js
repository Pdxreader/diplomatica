// Plain-language answers to the questions people most often ask about a country.
// Shown on the country page, marked up as FAQPage and repeated in the Markdown copy,
// so search snippets and AI assistants can quote one sentence with its year.

import { currentValues, getField, formatNum, rankOf } from './data.js';

const strip = (s) => (s ?? '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export function firstText(v) {
  if (v == null) return '';
  if (typeof v !== 'object') return String(v);
  if (v.text) return strip(v.text);
  const it = v.items?.find((i) => i.text);
  return it ? strip(it.text) : '';
}
const year = (obs) => (obs?.period ? ` (${obs.period})` : '');
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export function quickAnswers(e) {
  const v = currentValues(e.id);
  const num = (k) => { const o = v.get(k); return o?.value_num != null ? { o, t: formatNum(o, getField(k)) } : null; };
  const rk = (k) => (e.kind === 'sovereign' ? rankOf(e.id, k) : null);
  const rankNote = (k, what) => { const r = rk(k); return r ? ` That ranks ${ordinal(r.rank)} of ${r.of} countries by ${what}.` : ''; };
  const out = [];

  const pop = num('people.population');
  if (pop) out.push({ key: 'people.population', q: `What is the population of ${e.name}?`, a: `The population of ${e.name} is ${pop.t}${year(pop.o)}.${rankNote('people.population', 'population')}` });
  if (e.capital) out.push({ key: 'government.capital', q: `What is the capital of ${e.name}?`, a: `The capital of ${e.name} is ${e.capital}.` });
  const area = num('geography.area');
  if (area) out.push({ key: 'geography.area', q: `How big is ${e.name}?`, a: `${e.name} has a total area of ${area.t}.${rankNote('geography.area', 'area')}` });
  const gdp = num('economy.gdp_ppp');
  if (gdp) out.push({ key: 'economy.gdp_ppp', q: `What is the GDP of ${e.name}?`, a: `${e.name}'s GDP at purchasing power parity is ${gdp.t}${year(gdp.o)}.${num('economy.gdp_nominal') ? ` At the official exchange rate it is ${num('economy.gdp_nominal').t}${year(num('economy.gdp_nominal').o)}.` : ''}` });
  const pc = num('economy.gdp_per_capita_ppp');
  if (pc) out.push({ key: 'economy.gdp_per_capita_ppp', q: `What is the GDP per person in ${e.name}?`, a: `GDP per person (PPP) in ${e.name} is ${pc.t}${year(pc.o)}.${rankNote('economy.gdp_per_capita_ppp', 'GDP per person')}` });
  const life = num('people.life_expectancy');
  if (life) out.push({ key: 'people.life_expectancy', q: `What is the life expectancy in ${e.name}?`, a: `Life expectancy at birth in ${e.name} is ${life.t}${year(life.o)}.` });
  const lang = firstText(v.get('people.languages')?.value);
  if (lang) out.push({ key: 'people.languages', q: `What language is spoken in ${e.name}?`, a: `Languages of ${e.name}: ${lang}` });
  const gov = firstText(v.get('government.government_type')?.value);
  if (gov) out.push({ key: 'government.government_type', q: `What type of government does ${e.name} have?`, a: `${e.name} is ${/^[aeiou]/i.test(gov) ? 'an' : 'a'} ${lc(gov)}.` });
  const cur = firstText(v.get('economy.exchange_rates')?.value).replace(/\s*per US dollar\s*-?$/, '');
  if (cur) out.push({ key: 'economy.exchange_rates', q: `What currency does ${e.name} use?`, a: `${e.name} uses ${cur}.` });
  return out;
}
