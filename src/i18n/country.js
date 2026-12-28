// Translated country pages: the parts of a country page that are built from numbers,
// names and dates, so they translate cleanly (key figures, leaders, questions and
// answers, latest figures, rankings, neighbours). Long Factbook prose stays on the
// English page, which each translated page links to.
//
// Every answer quotes a cited value on the page, exactly like the English answers in
// src/lib/answers.js; only the sentence around the value is translated.
import fs from 'node:fs';
import path from 'node:path';
import {
  getEntities, getField, getSources, currentValues, rankOf, publicFields, KEY_FACTS, isSecurityKey,
} from '../lib/data.js';
import { firstText, borderCountries } from '../lib/answers.js';
import { FACTBOOK } from '../lib/country-page.js';
import { strings } from './strings/index.js';
import { placeName, capitalName, personName, EXTRA_PEOPLE } from './names.js';
import { localeOf } from './locales.js';
import { value as fmtValue, period as fmtPeriod, pct, list as fmtList, num as fmtNum, roughCount } from './format.js';
import { noPopulation, noCapital, placeIn } from '../lib/place-notes.js';

const candidates = (() => {
  const p = path.join(process.cwd(), 'datasets/wikidata-leaders/candidates.json');
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : [];
})();

// Fields with a translated label; only these appear in translated tables.
export const fieldLabel = (lang, key) => strings(lang).fields[key] ?? null;

// Rankings that have translated pages: public, non-security, with a translated label.
export const translatedRankKeys = (lang = 'es') => new Set(publicFields()
  .filter((f) => f.rankable && !isSecurityKey(f.key) && strings(lang).fields[f.key]).map((f) => f.key));

// "(2025, World Bank)": the period and the publisher, unless it is the Factbook.
export function stamp(lang, obs, { who = true } = {}) {
  if (!obs) return '';
  const src = getSources().get(obs.source_id);
  const pub = who && src && src.id !== FACTBOOK ? (src.publisher.length > 40 ? src.short_name ?? src.publisher : src.publisher) : null;
  const parts = [fmtPeriod(lang, obs.period), pub].filter(Boolean);
  return parts.length ? strings(lang).stamp(parts) : '';
}

export const shortSourceOf = (obs) => {
  const s = getSources().get(obs.source_id);
  return obs.source_id === FACTBOOK ? 'CIA World Factbook' : s?.short_name ?? s?.publisher ?? obs.source_id;
};

// "1 May 2019" -> a Date, for the leaders' "since" dates.
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function parseDay(s) {
  const m = String(s ?? '').match(/(\d{1,2}) (\w+) (\d{4})/);
  const mi = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  return mi >= 0 ? `${m[3]}-${String(mi + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

// Head of state and head of government, with names in this language where Wikidata has them.
export function leaders(lang, e) {
  const obs = currentValues(e.id).get('government.leaders');
  if (!obs?.value?.items) return { obs: null, lines: [] };
  return { obs, lines: leaderLines(lang, e.id, obs.value.items) };
}

// The head of state and government lines of a "Current leaders" value (its items), with
// translated role names and, where Wikidata has them, translated person names. Used by
// country pages and the World Monitor (which reads both sides of a change).
export function leaderLines(lang, entityId, items) {
  const T = strings(lang).ui;
  const lines = [];
  for (const it of items ?? []) {
    const both = /head of state and government/i.test(it.label);
    const role = both ? 'both' : /head of state/i.test(it.label) ? 'hos' : /head of government/i.test(it.label) ? 'hog' : null;
    if (!role) continue;
    const text = firstText(it);
    const en = text.split(/, since /)[0].replace(/\s*\([^)]*\)\s*$/, '').trim();
    const sinceIso = parseDay(text.split(/, since /)[1]);
    const cand = candidates.find((c) => c.entity_id === entityId && c.name === en);
    const nameOf = (n, qid = EXTRA_PEOPLE[n]) => personName(qid, lang, n);
    // Two people can share an office (San Marino's captains regent, Andorra's co-princes).
    const pair = en.split(' and ');
    const name = pair.length === 2 && pair.every((n) => EXTRA_PEOPLE[n])
      ? new Intl.ListFormat(localeOf(lang).intl, { type: 'conjunction' }).format(pair.map((n) => nameOf(n)))
      : nameOf(en, cand?.person);
    lines.push({
      role, roleText: role === 'both' ? `${T.hos} / ${T.hog}` : T[role],
      name, en, since: sinceIso ? fmtPeriod(lang, sinceIso) : null, sinceIso,
    });
  }
  return lines;
}

const CURRENCY_FIX = { RMB: 'CNY' };
function currencyCode(e, v) {
  const t = firstText(v.get('economy.currency')?.value) || (v.get('economy.exchange_rates')?.value?.items?.find((i) => /^currency$/i.test(i.label))?.text ?? '');
  const code = t.match(/\(([A-Z]{3})\)/)?.[1] ?? (e.iso3 === 'USA' ? 'USD' : null);
  return code ? CURRENCY_FIX[code] ?? code : null;
}
export function currencyName(lang, code) {
  if (!code) return null;
  try { return new Intl.DisplayNames([lang === 'zh' ? 'zh-CN' : lang === 'pt' ? 'pt-BR' : lang], { type: 'currency', fallback: 'none' }).of(code) ?? null; } catch { return null; }
}

// Key figure tiles, as on the English page.
export function keyFacts(lang, e) {
  const S = strings(lang);
  const v = currentValues(e.id);
  return KEY_FACTS.map((k) => {
    const key = k.keys.find((x) => v.get(x) && (k.text || v.get(x).value_num != null)) ?? k.keys[0];
    const obs = v.get(key);
    let text = null;
    if (key === 'government.capital') text = capitalName(e, lang);
    else if (k.label === 'Currency') { const c = currencyCode(e, v); text = c ? `${currencyName(lang, c) ?? c} (${c})` : null; }
    else if (obs?.value_num != null) text = fmtValue(lang, obs, getField(key));
    if (!text) return null;
    const enLabel = key.endsWith('_ppp') && k.label.startsWith('GDP') ? `${k.label} (PPP)` : k.label;
    const f = getField(key);
    return { key, obs, text, label: S.keyFacts[enLabel] ?? S.keyFacts[k.label] ?? enLabel, noPeriod: k.noPeriod || key === 'government.capital', rank: f?.rankable && e.kind === 'sovereign' ? rankOf(e.id, key) : null };
  }).filter(Boolean);
}

// Questions and answers, in topic order.
export function answers(lang, e) {
  const S = strings(lang), Q = S.qa;
  const v = currentValues(e.id);
  const n = placeName(e, lang);
  const out = [];
  const val = (k) => { const o = v.get(k); return o?.value_num != null ? fmtValue(lang, o, getField(k)) : null; };
  const st = (k) => stamp(lang, v.get(k));
  const rk = (k) => { if (e.kind !== 'sovereign' || !getField(k)?.rankable) return ''; const r = rankOf(e.id, k); return r ? S.rankNote(r.rank, r.of, S.fields[k] ?? getField(k).label) : ''; };
  const add = (topic, key, fn, ctx, obs = v.get(key)) => { const [q, a] = fn({ n, ...ctx }); if (q && a) out.push({ topic, key, q, a, obs: obs ?? null }); };
  const place = !['world', 'ocean'].includes(e.kind);

  if (val('people.population')) add('basics', 'people.population', Q.population, { v: val('people.population'), s: st('people.population'), r: rk('people.population'), x: roughCount(lang, v.get('people.population').value_num) });
  const nobody = !val('people.population') && noPopulation(e);
  if (nobody) add('basics', 'people.population', Q.noPopulation, { uninhabited: nobody.uninhabited, summer: nobody.summer && fmtNum(lang, nobody.summer, 0), winter: nobody.winter && fmtNum(lang, nobody.winter, 0) }, nobody.obs);
  const cap = capitalName(e, lang);
  if (cap) add('basics', 'government.capital', Q.capital, { c: cap }, v.get('government.capital'));
  const noCap = noCapital(e);
  if (noCap) add('basics', 'government.capital', Q.noCapital, { rotating: noCap.rotating, offices: noCap.offices && placeIn(noCap.offices, lang), from: noCap.from && placeIn(noCap.from, lang) }, noCap.obs);
  const L = leaders(lang, e);
  if (L.lines.length) add('basics', 'government.leaders', Q.leaders, { asOf: fmtPeriod(lang, L.obs.period), lines: L.lines.map((l) => ({ role: l.roleText, name: l.name, since: l.since })) }, L.obs);
  if (val('geography.area')) add('basics', 'geography.area', Q.area, { v: val('geography.area'), r: rk('geography.area') });
  const code = place ? currencyCode(e, v) : null;
  const cname = currencyName(lang, code);
  if (cname) add('basics', v.get('economy.currency') ? 'economy.currency' : 'economy.exchange_rates', Q.currency, { c: cname, code });
  if (!place) return out;

  // Time, holidays and travel
  const off = v.get('travel.utc_offset'), count = v.get('travel.time_zone_count');
  const capZone = firstText(v.get('travel.capital_time_zone')?.value);
  const dst = firstText(v.get('travel.daylight_saving')?.value);
  if (off && count?.value_num === 1) add('travel', 'travel.utc_offset', Q.timezone, { off: firstText(off.value), zone: capZone, dst: !/^No\b/.test(dst) }, off);
  else if (off && count?.value_num > 1) { const [from, to] = firstText(off.value).split(' to '); if (to) add('travel', 'travel.time_zone_count', Q.zones, { count: count.value_num, from, to }, count); }
  const hc = v.get('travel.public_holiday_count');
  if (hc?.value_num && v.get('travel.public_holidays')) add('travel', 'travel.public_holidays', Q.holidays, { count: hc.value_num, year: hc.period }, v.get('travel.public_holidays'));
  const us = v.get('travel.us_advisory_level');
  if (us?.value_num) add('travel', 'travel.us_advisory_level', Q.advisory, { level: S.units.levelName(us.value_num), date: fmtPeriod(lang, us.period) }, us);

  // Economy: pay and hours (shown with travel in English too)
  if (val('economy.average_monthly_earnings_usd')) add('economy', 'economy.average_monthly_earnings_usd', Q.salary, { v: val('economy.average_monthly_earnings_usd'), s: st('economy.average_monthly_earnings_usd'), ppp: val('economy.average_monthly_earnings_ppp'), r: rk('economy.average_monthly_earnings_usd') });
  if (val('economy.minimum_wage_monthly_usd')) add('economy', 'economy.minimum_wage_monthly_usd', Q.minWage, { v: val('economy.minimum_wage_monthly_usd'), s: st('economy.minimum_wage_monthly_usd') });
  if (val('people.average_weekly_hours')) add('economy', 'people.average_weekly_hours', Q.hours, { v: val('people.average_weekly_hours'), s: st('people.average_weekly_hours'), r: rk('people.average_weekly_hours') });

  // People and society
  const g = v.get('people.population_growth');
  if (g?.value_num != null) add('people', 'people.population_growth', Q.growth, { g: pct(lang, Math.abs(g.value_num)), s: st('people.population_growth'), dir: g.value_num === 0 ? 'flat' : g.value_num > 0 ? 'up' : 'down' });
  const dens = v.get('derived.population_density');
  if (dens?.value_num >= 1) add('people', 'derived.population_density', Q.density, { v: val('derived.population_density'), s: st('derived.population_density'), r: rk('derived.population_density') });
  for (const [k, fn] of [['people.median_age', Q.medianAge], ['people.life_expectancy', Q.life]]) if (val(k)) add('people', k, fn, { v: val(k), s: st(k), r: rk(k) });
  for (const [k, fn] of [['people.fertility_rate', Q.fertility], ['communications.internet_users', Q.internet]]) if (val(k)) add('people', k, fn, { v: val(k), s: st(k) });

  // Economy
  const nom = val('economy.gdp_nominal'), ppp = val('economy.gdp_ppp');
  if (nom || ppp) {
    const k = nom ? 'economy.gdp_nominal' : 'economy.gdp_ppp';
    add('economy', k, Q.gdp, { v: nom ?? ppp, s: st(k), r: rk(k), nominal: !!nom, ppp: nom && ppp ? `${ppp}${st('economy.gdp_ppp')}` : null });
  }
  const pcKey = v.get('economy.gdp_per_capita_nominal')?.value_num != null ? 'economy.gdp_per_capita_nominal' : 'economy.gdp_per_capita_ppp';
  if (val(pcKey)) add('economy', pcKey, Q.gdpPc, { v: val(pcKey), s: st(pcKey), r: rk(pcKey), nominal: pcKey.endsWith('nominal') });
  const gr = v.get('economy.gdp_growth_real');
  if (gr?.value_num != null) add('economy', 'economy.gdp_growth_real', Q.econGrowth, { v: pct(lang, Math.abs(gr.value_num)), s: st('economy.gdp_growth_real'), neg: gr.value_num < 0 });
  if (val('economy.unemployment_rate')) add('economy', 'economy.unemployment_rate', Q.unemployment, { v: val('economy.unemployment_rate'), s: st('economy.unemployment_rate') });
  const inf = v.get('economy.inflation_cpi');
  if (inf?.value_num != null) {
    const src = getSources().get(inf.source_id);
    add('economy', 'economy.inflation_cpi', Q.inflation, { v: val('economy.inflation_cpi'), when: fmtPeriod(lang, inf.period), monthly: /^\d{4}-\d{2}$/.test(inf.period ?? ''), who: src && src.id !== FACTBOOK ? S.stamp([src.publisher]) : '' });
  }
  const pov = v.get('economy.poverty_rate');
  if (pov?.value_num > 0) add('economy', 'economy.poverty_rate', Q.poverty, { v: val('economy.poverty_rate'), s: st('economy.poverty_rate') });
  if (val('economy.public_debt')) add('economy', 'economy.public_debt', Q.debt, { v: val('economy.public_debt'), s: st('economy.public_debt') });

  // Geography
  const borders = borderCountries(e, getEntities());
  const lb = v.get('geography.land_boundaries');
  if (borders.length) add('geography', 'geography.land_boundaries', Q.borders, { count: borders.length, list: fmtList(lang, borders.map((b) => placeName(b, lang))) });
  else if (lb && /^0 km$/.test(firstText(lb.value))) add('geography', 'geography.land_boundaries', Q.noBorders, {});

  const order = ['basics', 'travel', 'people', 'economy', 'government', 'geography'];
  return out.sort((a, b) => order.indexOf(a.topic) - order.indexOf(b.topic));
}
