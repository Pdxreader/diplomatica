// Plain-language answers to the questions people most often ask about a country.
// Shown on the country page, marked up as FAQPage and repeated in the Markdown copy,
// so search snippets and AI assistants can quote one sentence with its year and source.

import { nameCase } from './display.js';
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

export function quickAnswers(e) {
  const v = currentValues(e.id);
  const the = nameIn(e), The = NameIn(e);
  const num = (k) => { const o = v.get(k); return o?.value_num != null ? { o, t: formatNum(o, getField(k)) } : null; };
  const rk = (k) => (e.kind === 'sovereign' && getField(k)?.rankable ? rankOf(e.id, k) : null);
  const rankNote = (k, what) => { const r = rk(k); return r ? ` That ranks ${ordinal(r.rank)} of ${r.of} countries by ${what}.` : ''; };
  const out = [];

  const pop = num('people.population');
  if (pop) out.push({ key: 'people.population', q: `What is the population of ${the}?`, a: `The population of ${the} is ${pop.t}${stamp(pop.o)}.${rankNote('people.population', 'population')}` });
  if (e.capital) out.push({ key: 'government.capital', q: `What is the capital of ${the}?`, a: `The capital of ${the} is ${e.capital.replace(/\.$/, '')}.` });

  const leaders = v.get('government.leaders')?.value?.items;
  const exec = v.get('government.executive_branch')?.value?.items;
  if (leaders?.[0]) {
    const role = leaders[0].label.replace(/\s*\(.*\)$/, '');
    const asOf = stamp({ ...v.get('government.leaders'), source_id: 'cia-factbook-final' }).replace(/^ \(|\)$/g, '');
    out.push({ key: 'government.leaders', q: `Who leads ${the}?`, a: `${asOf ? `As of ${asOf}, the` : 'The'} ${/ of /.test(role) ? role : `${lc(role)} of ${the}`} is ${strip(leaders[0].text).replace(/, since /, ', in office since ')}.` });
  } else {
    const head = exec?.find((i) => /chief of state/i.test(i.label))?.text;
    if (head) out.push({ key: 'government.executive_branch', q: `Who leads ${the}?`, a: `The chief of state of ${the} is ${nameCase(strip(head).replace(/;.*$/, '').replace(/\s*\(since/, ', in office since').replace(/\)$/, ''))}${v.get('government.executive_branch')?.period ? ` (as of ${v.get('government.executive_branch').period})` : ''}.` });
  }

  const area = num('geography.area');
  if (area) out.push({ key: 'geography.area', q: `How big is ${the}?`, a: `${The} has a total area of ${area.t}.${rankNote('geography.area', 'area')}` });

  const nom = num('economy.gdp_nominal'), ppp = num('economy.gdp_ppp');
  if (nom || ppp) {
    const lead = nom ?? ppp;
    const k = nom ? 'economy.gdp_nominal' : 'economy.gdp_ppp';
    const kind = nom ? 'in current dollars' : 'at purchasing power parity';
    const extra = nom && ppp ? ` At purchasing power parity it is ${ppp.t}${stamp(ppp.o)}.` : '';
    out.push({ key: k, q: `What is the GDP of ${the}?`, a: `${possessive(The)} GDP ${kind} is ${lead.t}${stamp(lead.o)}.${rankNote(k, 'GDP')}${extra}` });
  }
  const pc = num('economy.gdp_per_capita_nominal') ?? num('economy.gdp_per_capita_ppp');
  if (pc) {
    const k = v.get('economy.gdp_per_capita_nominal')?.value_num != null ? 'economy.gdp_per_capita_nominal' : 'economy.gdp_per_capita_ppp';
    out.push({ key: k, q: `What is the GDP per person in ${the}?`, a: `GDP per person ${k.endsWith('nominal') ? 'in current dollars' : '(PPP)'} in ${the} is ${pc.t}${stamp(pc.o)}.${rankNote(k, 'GDP per person')}` });
  }
  const un = num('economy.unemployment_rate');
  if (un) out.push({ key: 'economy.unemployment_rate', q: `What is the unemployment rate in ${the}?`, a: `The unemployment rate in ${the} is ${un.t}${stamp(un.o)}.` });
  const inf = num('economy.inflation_cpi');
  if (inf) {
    const monthly = /^\d{4}-\d{2}$/.test(inf.o.period ?? '');
    const when = stamp({ ...inf.o, source_id: 'cia-factbook-final' }).replace(/^ \(|\)$/g, '');
    const src = getSources().get(inf.o.source_id);
    const who = src && src.id !== 'cia-factbook-final' ? ` (${src.publisher})` : '';
    out.push({ key: 'economy.inflation_cpi', q: `What is the inflation rate in ${the}?`, a: `Consumer prices in ${the} rose ${inf.t}${when ? (monthly ? ` over the 12 months to ${when}` : ` in ${when}`) : ''}${who}.` });
  }
  const life = num('people.life_expectancy');
  if (life) out.push({ key: 'people.life_expectancy', q: `What is the life expectancy in ${the}?`, a: `Life expectancy at birth in ${the} is ${life.t}${stamp(life.o)}.` });
  const lang = firstText(v.get('people.languages')?.value);
  if (lang) out.push({ key: 'people.languages', q: `What language is spoken in ${the}?`, a: `Languages of ${the}: ${lang}` });
  const gov = firstText(v.get('government.government_type')?.value);
  if (gov) out.push({ key: 'government.government_type', q: `What type of government does ${the} have?`, a: `${The} is ${/^[aeiou]/i.test(gov) ? 'an' : 'a'} ${lc(gov)}.` });
  const cur = currency(e, v);
  if (cur) out.push({ key: v.get('economy.currency') ? 'economy.currency' : 'economy.exchange_rates', q: `What currency does ${the} use?`, a: `${The} uses ${cur}.` });
  return out;
}
