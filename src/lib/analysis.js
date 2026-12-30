// Written analysis on the pages people actually searched for (12 country comparisons, five
// airport pages and four group pages, picked from Search Console, 12 to 18 Dec 2026), and on
// country pages and five list guides (specs in ./analysis-places.js).
//
// The words are written by hand for each page and language (src/i18n/analysis/), and every
// number in them is a {token} worked out here from a cited source: the World Bank's long-run
// series (datasets/wb-wdi/long-run.json), OurAirports, or our group membership list. So a
// refresh updates the numbers, and `check` fails the tests when a refresh makes a sentence
// untrue ("passed in 2016", "less than half"), which is the signal to rewrite it.
import fs from 'node:fs';
import path from 'node:path';
import { getGroups, groupMembers, getSources, getLicenses, getEntities, currentValue, ranking } from './data.js';
import { COUNTRY_PAGES, GUIDE_PAGES, PLACE_SOURCES } from './analysis-places.js';
import { placeAirports, metres } from './airports.js';
import { getPair } from './versus.js';

let cache;
export const longRun = () => (cache ??= JSON.parse(fs.readFileSync(path.join(process.cwd(), 'datasets/wb-wdi/long-run.json'), 'utf8')));
const at = (iso, s, y) => longRun().series[s]?.values[iso]?.[y] ?? null;

// When the analysis text was last written or changed.
export const ANALYSIS_DATE = '2026-12-29';

// ---- Country comparisons -----------------------------------------------------------
// Expressions read `a.g.2000`: side a or b (or an ISO code), series key, year.
//   x:kind        the value itself        x/y:pct    x as a percentage of y
//   x/y:times     how many times y        x^y:grow   percent change from y to x, no sign
// Series: g GDP per person (PPP, 2021 prices), m GDP (PPP), n GDP (current US$), p population,
// w output per worker, e people 15+ in work, f children per woman, o people 65+, x exports,
// k manufacturing, a farming, r resource rents, c CO2 per person, q Gini, z electricity, l life expectancy.
const PAIRS = {
  'spain-vs-italy': {
    chart: 'g',
    facts: { r00: 'a.g.2000/b.g.2000:pct', r19: 'a.g.2019/b.g.2019:pct', r25: 'a.g.2025/b.g.2025:pct', ag: 'a.g.2025^a.g.2000:grow', bg: 'b.g.2025^b.g.2000:grow', w: 'b.w.2025^a.w.2025:grow', ae: 'a.e.2025:pct', be: 'b.e.2025:pct', ap: 'a.p.2025^a.p.2000:grow', bp: 'b.p.2025^b.p.2000:grow', af: 'a.f.2024:dec', bf: 'b.f.2024:dec', mig: 'a.i.2000+2025:people' },
    check: (v) => [v('a.g.2025') < v('b.g.2025'), v('b.w.2025') < v('b.w.2000'), v('a.e.2025') > v('b.e.2025'), v('a.g.2025') / v('b.g.2025') < v('a.g.2019') / v('b.g.2019')],
  },
  'russia-vs-ukraine': {
    chart: 'g',
    facts: { r90: 'b.g.1990/a.g.1990:pct', r00: 'b.g.2000/a.g.2000:pct', r21: 'b.g.2021/a.g.2021:pct', r22: 'b.g.2022/a.g.2022:pct', r25: 'b.g.2025/a.g.2025:pct', ag: 'a.g.2025^a.g.1990:grow', bg: 'b.g.2025^b.g.1990:grow', ar: 'a.r.2021:pct', br: 'b.r.2021:pct', p90: 'b.p.1990:people', p25: 'b.p.2025:people', pf: 'b.p.2025^b.p.1990:grow', bf: 'b.f.2024:dec', af: 'a.f.2024:dec' },
    check: (v) => [v('a.g.2025') > v('a.g.1990'), v('b.g.2025') < v('b.g.1990'), v('b.f.2024') < 1.05, [2010, 2015, 2019, 2021].every((y) => v(`b.g.${y}`) < v('b.g.1990'))],
  },
  'brazil-vs-mexico': {
    chart: 'g',
    facts: { r00: 'a.g.2000/b.g.2000:pct', r13: 'a.g.2013/b.g.2013:pct', r17: 'a.g.2017/b.g.2017:pct', r25: 'a.g.2025/b.g.2025:pct', ag: 'a.g.2025^a.g.2000:grow', bg: 'b.g.2025^b.g.2000:grow', bw: 'b.w.2025^b.w.1991:grow', aw: 'a.w.2025^a.w.1991:grow', lead: 'b.w.2025^a.w.2025:grow', ax: 'a.x.2025:pct', bx: 'b.x.2025:pct', ak: 'a.k.2025:pct', bk: 'b.k.2025:pct' },
    check: (v) => [v('a.g.2025') < v('b.g.2025'), v('b.w.2025') < v('b.w.1991'), v('a.w.2025') > v('a.w.1991'), v('b.g.2025') / v('b.g.2000') < 1.12],
  },
  'china-vs-japan': {
    chart: 'g',
    facts: { r90: 'a.g.1990/b.g.1990:pct', r25: 'a.g.2025/b.g.2025:pct', mt: 'a.m.2025/b.m.2025:times', nt: 'a.n.2025/b.n.2025:times', w91: 'a.w.1991/b.w.1991:pct', w25: 'a.w.2025/b.w.2025:pct', ao: 'a.o.2025:pct', bo95: 'b.o.1995:pct', bg95: 'b.g.1995:usd', ag25: 'a.g.2025:usd', af: 'a.f.2024:dec', bf: 'b.f.2024:dec' },
    check: (v) => [v('a.m.1999') < v('b.m.1999'), v('a.m.2000') > v('b.m.2000'), v('a.n.2009') < v('b.n.2009'), v('a.n.2010') > v('b.n.2010'), Math.abs(v('b.o.1995') - v('a.o.2025')) < 0.6, v('a.f.2024') < v('b.f.2024'), v('b.g.2025') / v('a.g.2025') > 1.8],
  },
  'germany-vs-poland': {
    chart: 'g',
    facts: { r90: 'b.g.1990/a.g.1990:pct', r04: 'b.g.2004/a.g.2004:pct', r25: 'b.g.2025/a.g.2025:pct', bg: 'b.g.2025^b.g.2019:grow', bw: 'b.w.2025/b.w.2000:times', w00: 'b.w.2000/a.w.2000:pct', w25: 'b.w.2025/a.w.2025:pct', n25: 'b.n.2025/a.n.2025:pct', m25: 'b.m.2025/a.m.2025:pct', bf: 'b.f.2024:dec', af: 'a.f.2024:dec', bp: 'b.p.2025^b.p.2000:grow', bo00: 'b.o.2000:pct', bo25: 'b.o.2025:pct' },
    check: (v) => [Math.abs(v('a.g.2025') / v('a.g.2019') - 1) < 0.01, v('b.f.2024') < v('a.f.2024'), v('b.p.2025') < v('b.p.2000'), v('b.n.2025') / v('a.n.2025') < v('b.m.2025') / v('a.m.2025')],
  },
  'mexico-vs-spain': {
    chart: 'g',
    facts: { m25: 'a.m.2025^b.m.2025:grow', p25: 'a.p.2025/b.p.2025:times', r90: 'a.g.1990/b.g.1990:pct', r25: 'a.g.2025/b.g.2025:pct', w25: 'a.w.2025/b.w.2025:pct', ae: 'a.e.2025:pct', be: 'b.e.2025:pct', ao: 'a.o.2025:pct', bo: 'b.o.2025:pct', af: 'a.f.2024:dec', bf: 'b.f.2024:dec', aq: 'a.q.2024:dec1', bq: 'b.q.2023:dec1' },
    check: (v) => [v('a.m.2025') > v('b.m.2025'), v('a.g.2025') / v('b.g.2025') < v('a.g.1990') / v('b.g.1990'), v('a.e.2025') > v('b.e.2025'), v('a.f.2024') < 2.1],
  },
  'north-korea-vs-south-korea': {
    chart: 'l',
    facts: { al70: 'a.l.1970:dec1', bl70: 'b.l.1970:dec1', al00: 'a.l.2000:dec1', bl00: 'b.l.2000:dec1', al24: 'a.l.2024:dec1', bl24: 'b.l.2024:dec1', af: 'a.f.2024:dec', bf: 'b.f.2024:dec', ao: 'a.o.2025:pct', bo: 'b.o.2025:pct', az: 'a.z.2023:pct', ac90: 'a.c.1990:dec1', bc90: 'b.c.1990:dec1', ac24: 'a.c.2024:dec1', bc24: 'b.c.2024:dec1' },
    check: (v) => [v('a.l.1985') > v('b.l.1985'), v('a.l.1990') < v('b.l.1990'), v('a.l.1994') > 70, [1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002].every((y) => Math.abs(v(`a.l.${y}`) - v('a.l.2000')) < 0.2), v('a.l.2003') > 69, v('a.f.2024') > 2 * v('b.f.2024'), v('b.o.2025') > v('a.o.2025'), at('PRK', 'g', '2020') == null],
  },
  'germany-vs-austria': {
    chart: 'g',
    facts: { r09: 'b.g.2009^a.g.2009:grow', r25: 'b.g.2025^a.g.2025:grow', m25: 'a.m.2025/b.m.2025:times', w25: 'b.w.2025^a.w.2025:grow', ae: 'a.e.2025:pct', be: 'b.e.2025:pct', ap: 'a.p.2025^a.p.2000:grow', bp: 'b.p.2025^b.p.2000:grow', ax: 'a.x.2025:pct', bx: 'b.x.2025:pct', ak: 'a.k.2025:pct', bk: 'b.k.2025:pct' },
    check: (v) => [v('b.g.2025') > v('a.g.2025'), Math.abs(v('a.g.2025') / v('a.g.2019') - 1) < 0.01, Math.abs(v('b.g.2025') / v('b.g.2019') - 1) < 0.01, v('a.e.2025') > v('b.e.2025'), v('b.g.2009') / v('a.g.2009') > 1.11],
  },
  'argentina-vs-chile': {
    chart: 'g',
    facts: { r90: 'b.g.1990/a.g.1990:pct', r25: 'b.g.2025^a.g.2025:grow', ag: 'a.g.2025^a.g.1990:grow', bt: 'b.g.2025/b.g.1990:times', ad: 'a.g.1990-2025:falls', bd: 'b.g.1990-2025:falls', aw: 'a.w.2025^a.w.2010:grow', bw: 'b.w.2025^b.w.2010:grow', aq: 'a.q.2024:dec1', bq: 'b.q.2024:dec1', ar: 'a.r.2021:pct', br: 'b.r.2021:pct', af: 'a.f.2024:dec', bf: 'b.f.2024:dec' },
    check: (v) => [v('b.g.2017') < v('a.g.2017'), [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025].every((y) => v(`b.g.${y}`) > v(`a.g.${y}`)), v('a.w.2025') < v('a.w.2010'), v('b.w.2025') > v('b.w.2010')],
  },
  'brazil-vs-portugal': {
    chart: 'g',
    facts: { m25: 'a.m.2025/b.m.2025:times', p90: 'a.p.1990/b.p.1990:times0', p25: 'a.p.2025/b.p.2025:times0', r90: 'a.g.1990/b.g.1990:pct', r00: 'a.g.2000/b.g.2000:pct', r13: 'a.g.2013/b.g.2013:pct', r25: 'a.g.2025/b.g.2025:pct', w25: 'a.w.2025/b.w.2025:pct', ax: 'a.x.2025:pct', bx: 'b.x.2025:pct', aq: 'a.q.2023:dec1', bq: 'b.q.2023:dec1', ao: 'a.o.2025:pct', bo: 'b.o.2025:pct' },
    check: (v) => [v('a.g.2025') / v('b.g.2025') < 0.52, v('a.g.2025') / v('b.g.2025') > 0.47, v('a.w.2025') / v('b.w.2025') < 0.52],
  },
  'united-states-vs-mexico': {
    chart: 'g',
    facts: { r90: 'b.g.1990/a.g.1990:pct', r25: 'b.g.2025/a.g.2025:pct', ag: 'a.g.2025^a.g.1990:grow', bg: 'b.g.2025^b.g.1990:grow', bx90: 'b.x.1990:pct', bx25: 'b.x.2025:pct', ae: 'a.e.2025:pct', be: 'b.e.2025:pct', aw: 'a.w.2025^a.w.1991:grow', bw: 'b.w.2025^b.w.1991:grow', w25: 'b.w.2025/a.w.2025:pct', bf90: 'b.f.1990:dec', bf24: 'b.f.2024:dec', af90: 'a.f.1990:dec', af24: 'a.f.2024:dec' },
    check: (v) => [v('b.g.2025') / v('a.g.2025') < v('b.g.1990') / v('a.g.1990'), Math.abs(v('a.e.2025') - v('b.e.2025')) < 2, v('b.w.2025') < v('b.w.1991')],
  },
  'united-states-vs-china': {
    chart: 'm',
    facts: { m25: 'b.m.2025^a.m.2025:grow', n25: 'b.n.2025/a.n.2025:pct', n21: 'b.n.2021/a.n.2021:pct', r90: 'b.g.1990/a.g.1990:pct', r25: 'b.g.2025/a.g.2025:pct', w25: 'b.w.2025/a.w.2025:pct', bf: 'b.f.2024:dec', af: 'a.f.2024:dec', ac: 'a.c.2024:dec1', bc: 'b.c.2024:dec1', bc90: 'b.c.1990:dec1', ac90: 'a.c.1990:dec1' },
    check: (v) => [v('b.m.2015') < v('a.m.2015'), v('b.m.2016') > v('a.m.2016'), v('b.n.2025') < v('a.n.2025'), Object.keys(longRun().series.n.values.CHN).every((y) => v(`b.n.${y}`) / v(`a.n.${y}`) <= v('b.n.2021') / v('a.n.2021'))],
  },
};
// The "then and now" table: series, first year, last year, format.
const THEN_NOW = [['g', 1990, 2025, 'usd'], ['w', 1991, 2025, 'usd'], ['e', 1991, 2025, 'pct'], ['f', 1990, 2024, 'dec'], ['o', 1990, 2025, 'pct']];

export const analysisPairs = () => Object.keys(PAIRS);
export const hasPairAnalysis = (slug) => slug in PAIRS;

function evaluate(expr, side) {
  const [body, kind] = expr.split(':');
  const read = (ref) => {
    const [who, s, y] = ref.split('.');
    const iso = side[who] ?? who;
    const v = at(iso, s, y);
    if (v == null) throw new Error(`analysis: no ${s} for ${iso} in ${y}`);
    return v;
  };
  let m;
  if ((m = body.match(/^(\w+)\.(\w)\.(\d{4})\+(\d{4})$/))) { let t = 0; for (let y = +m[3]; y <= +m[4]; y++) t += read(`${m[1]}.${m[2]}.${y}`); return { n: t, kind }; }
  if ((m = body.match(/^(\w+)\.(\w)\.(\d{4})-(\d{4})$/))) { let t = 0; for (let y = +m[3] + 1; y <= +m[4]; y++) t += read(`${m[1]}.${m[2]}.${y}`) < read(`${m[1]}.${m[2]}.${y - 1}`) ? 1 : 0; return { n: t, kind: 'int' }; }
  if (body.includes('/')) { const [x, y] = body.split('/').map(read); return { n: kind === 'pct' ? (100 * x) / y : x / y, kind }; }
  if (body.includes('^')) { const [x, y] = body.split('^').map(read); return { n: Math.abs(100 * (x / y - 1)), kind: kind === 'grow1' ? 'pct1' : 'pct' }; }
  if (body.includes('~')) { const [x, y] = body.split('~').map(read); return { n: x - y, kind }; }
  if (kind === 'left') return { n: -read(body), kind: 'people' }; // net migration, when more people leave than arrive
  return { n: read(body), kind };
}

export function pairAnalysis(slug) {
  const spec = PAIRS[slug];
  if (!spec) return null;
  const { a, b } = getPair(slug);
  const side = { a: a.iso3, b: b.iso3 };
  const value = (ref) => evaluate(`${ref}:raw`, side).n;
  const rows = THEN_NOW.map(([s, y0, y1, kind]) => {
    const cells = [a, b].map((e) => [y0, y1].map((y) => at(e.iso3, s, y)));
    return cells.flat().some((v) => v == null) ? null : { s, y0, y1, kind, cells, code: longRun().series[s].code };
  }).filter(Boolean);
  const used = new Set([spec.chart, ...rows.map((r) => r.s), ...Object.values(spec.facts).flatMap((x) => [...x.matchAll(/\w+\.(\w)\.\d{4}/g)].map((m) => m[1]))]);
  return {
    slug, a, b, chart: spec.chart, rows,
    facts: Object.fromEntries(Object.entries(spec.facts).map(([k, x]) => [k, evaluate(x, side)])),
    checks: spec.check(value),
    series: [...used].map((s) => ({ key: s, ...longRun().series[s] })),
  };
}

// ---- Airport pages -------------------------------------------------------------------
const km = (p, q) => {
  const r = Math.PI / 180, h = Math.sin(((q.lat - p.lat) * r) / 2) ** 2 + Math.cos(p.lat * r) * Math.cos(q.lat * r) * Math.sin(((q.lon - p.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
// City centres as the CIA World Factbook gives them (government.capital, to the minute).
const CENTRE = { tokyo: { lat: 35 + 41 / 60, lon: 139.75 }, berlin: { lat: 52 + 31 / 60, lon: 13.4 } };
const AIRPORTS = {
  japan: (A) => ({
    facts: { hnd: [A.from(CENTRE.tokyo, 'HND'), 'km'], nrt: [A.from(CENTRE.tokyo, 'NRT'), 'km'], hn: [A.km('HND', 'NRT'), 'km'], ki: [A.km('KIX', 'ITM'), 'km'], iu: [A.km('ITM', 'UKB'), 'km'], ku: [A.km('KIX', 'UKB'), 'km'], kix: [A.rwy('KIX'), 'm'], itm: [A.rwy('ITM'), 'm'], ukb: [A.rwy('UKB'), 'm'], sched: [A.sched, 'int'], large: [A.type('large'), 'int'], medium: [A.type('medium'), 'int'] },
    check: [A.rwy('KIX') > A.rwy('ITM'), A.rwy('ITM') > A.rwy('UKB'), A.km('KIX', 'UKB') < A.km('KIX', 'ITM')],
  }),
  germany: (A) => ({
    facts: { fh: [A.km('FRA', 'HHN'), 'km'], dw: [A.km('DUS', 'NRN'), 'km'], dc: [A.km('DUS', 'CGN'), 'km'], mm: [A.km('MUC', 'FMM'), 'km'], ber: [A.from(CENTRE.berlin, 'BER'), 'km'], rwy: [A.rwy('FRA'), 'm'], sched: [A.sched, 'int'], large: [A.type('large'), 'int'], small: [A.type('small'), 'int'] },
    check: [A.rwy('FRA') === A.rwy('MUC'), A.rwy('FRA') === A.rwy('BER'), A.list.every((a) => (a.runway_ft ?? 0) <= A.get('FRA').runway_ft)],
  }),
  greenland: (A) => ({
    facts: { nuuk: [A.rwy('GOH'), 'm'], kan: [A.rwy('SFJ'), 'm'], qaq: [A.rwy('JJU'), 'm'], qn: [A.km('JJU', 'UAK'), 'km'], nk: [A.km('GOH', 'SFJ'), 'km'], sched: [A.sched, 'int'], heli: [A.type('heliport'), 'int'], fixed: [A.sched - A.type('heliport'), 'int'] },
    check: [Math.abs(A.rwy('JAV') - A.rwy('GOH')) < 10, A.get('UAK').type === 'heliport', A.get('JJU').type !== 'heliport', A.rwy('SFJ') > A.rwy('GOH')],
  }),
  switzerland: (A) => {
    const bsl = placeAirports('france').airports.find((x) => x.iata === 'BSL');
    return {
      facts: { zg: [A.km('ZRH', 'GVA'), 'km'], bz: [km(bsl, A.get('ZRH')), 'km'], zrh: [A.rwy('ZRH'), 'm'], gva: [A.rwy('GVA'), 'm'], brn: [A.rwy('BRN'), 'm'], pay: [A.rwy('VIP'), 'm'], sched: [A.sched, 'int'] },
      check: [!A.list.some((x) => x.iata === 'BSL'), A.sched === 5, ['ZRH', 'GVA', 'BRN', 'LUG', 'ACH'].every((c) => A.get(c).scheduled), !A.get('VIP').scheduled, A.type('large') === 2],
    };
  },
  brazil: (A) => ({
    facts: { gc: [A.km('GRU', 'CGH'), 'km'], gv: [A.km('GRU', 'VCP'), 'km'], gs: [A.km('GIG', 'SDU'), 'km'], gru: [A.rwy('GRU'), 'm'], cgh: [A.rwy('CGH'), 'm'], gig: [A.rwy('GIG'), 'm'], sdu: [A.rwy('SDU'), 'm'], sched: [A.sched, 'int'], large: [A.type('large'), 'int'], per: [longRun().series.p.values.BRA['2025'] / A.sched, 'people'] },
    check: [A.rwy('SDU') < A.rwy('GIG') / 2, A.rwy('CGH') < A.rwy('GRU'), A.sched > 100],
  }),
};
export const analysisAirports = () => Object.keys(AIRPORTS);
export function airportAnalysis(id) {
  if (!AIRPORTS[id]) return null;
  const p = placeAirports(id), list = p.airports, get = (c) => list.find((x) => x.iata === c);
  const out = AIRPORTS[id]({
    list, get, sched: p.scheduled, km: (x, y) => km(get(x), get(y)), from: (c, y) => km(c, get(y)), rwy: (c) => metres(get(c).runway_ft),
    type: (t) => list.filter((x) => x.scheduled && x.type === t).length,
  });
  return { id, facts: Object.fromEntries(Object.entries(out.facts).map(([k, [n, kind]]) => [k, { n, kind }])), checks: out.check };
}

// ---- Group pages (English, like the rest of /groups/) ----------------------------------
const FIVE = ['BRA', 'RUS', 'IND', 'CHN', 'ZAF'];
const YEARS = Array.from({ length: 36 }, (_, i) => 1990 + i);
const isoOf = (slug) => groupMembers(slug).map((m) => m.entity.iso3);
const share = (isos, s, y) => {
  const vals = isos.map((c) => at(c, s, y));
  return vals.some((v) => v == null) ? null : (100 * vals.reduce((t, v) => t + v, 0)) / at('WLD', s, y);
};
const GROUPS = {
  g20: () => {
    const g = isoOf('g20'), eu = isoOf('european-union').filter((c) => !g.includes(c));
    const f = (n) => ({ n, kind: 'pct' });
    return {
      facts: { count: { n: g.length, kind: 'int' }, m25: f(share(g, 'm', 2025)), n25: f(share(g, 'n', 2025)), p25: f(share(g, 'p', 2025)), p90: f(share(g, 'p', 1990)), m90: f(share(g, 'm', 1990)), top: f(share(['CHN', 'USA'], 'n', 2025)), eum: f(share(eu, 'm', 2025)), eun: f(share(eu, 'n', 2025)), eup: f(share(eu, 'p', 2025)), zaf: { n: at('ZAF', 'n', 2025) * 1, kind: 'money' }, arg: { n: at('ARG', 'n', 2025), kind: 'money' }, esp: { n: at('ESP', 'n', 2025), kind: 'money' }, nld: { n: at('NLD', 'n', 2025), kind: 'money' } },
      check: [g.length === 19, at('ESP', 'n', 2025) > at('ARG', 'n', 2025), at('NLD', 'n', 2025) > at('ARG', 'n', 2025), g.every((c) => c === 'ZAF' || at(c, 'n', 2025) > at('ZAF', 'n', 2025)), g.every((c) => ['ZAF', 'ARG'].includes(c) || at(c, 'n', 2025) > at('ARG', 'n', 2025)), Math.abs(share(g, 'm', 2025) - share(g, 'm', 1990)) < 2],
      lines: [{ name: 'Share of world GDP (PPP)', pts: YEARS.map((y) => [y, share(g, 'm', y)]) }, { name: 'Share of world population', pts: YEARS.map((y) => [y, share(g, 'p', y)]) }],
      chartTitle: 'G20 countries: share of world GDP and people',
    };
  },
  nato: () => {
    const g = isoOf('nato'), f = (n) => ({ n, kind: 'pct' }), within = (c, s) => (100 * at(c, s, 2025)) / g.reduce((t, x) => t + at(x, s, 2025), 0);
    const small = [...g].sort((x, y) => at(x, 'p', 2025) - at(y, 'p', 2025)).slice(0, 16);
    return {
      facts: { count: { n: g.length, kind: 'int' }, m00: f(share(g, 'm', 2000)), m25: f(share(g, 'm', 2025)), n25: f(share(g, 'n', 2025)), p25: f(share(g, 'p', 2025)), usn: f(within('USA', 'n')), usp: f(within('USA', 'p')), trp: f(within('TUR', 'p')), trn: f(within('TUR', 'n')), half: f((100 * small.reduce((t, c) => t + at(c, 'p', 2025), 0)) / g.reduce((t, c) => t + at(c, 'p', 2025), 0)) },
      check: [g.length === 32, within('USA', 'n') > 50, within('USA', 'p') < 40, g.reduce((t, c) => t + at(c, 'm', 2025) - at(c, 'm', 2000), 0) > 0, g.every((c) => ['USA', 'TUR'].includes(c) || at(c, 'p', 2025) < at('TUR', 'p', 2025))],
      lines: [{ name: 'Share of world GDP (PPP)', pts: YEARS.map((y) => [y, share(g, 'm', y)]).filter(([, v]) => v != null) }, { name: 'Share of world population', pts: YEARS.map((y) => [y, share(g, 'p', y)]) }],
      chartTitle: 'NATO members: share of world GDP and people',
    };
  },
  brics: () => {
    const g = isoOf('brics'), g7 = isoOf('g7'), f = (n) => ({ n, kind: 'pct' });
    return {
      facts: { count: { n: g.length, kind: 'int' }, five25: f(share(FIVE, 'm', 2025)), five90: f(share(FIVE, 'm', 1990)), ten25: f(share(g, 'm', 2025)), g725: f(share(g7, 'm', 2025)), g790: f(share(g7, 'm', 1990)), tenn: f(share(g, 'n', 2025)), g7n: f(share(g7, 'n', 2025)), chn: f((100 * at('CHN', 'm', 2025)) / g.reduce((t, c) => t + at(c, 'm', 2025), 0)), nochn: f(share(g.filter((c) => c !== 'CHN'), 'm', 2025)), tenp: f(share(g, 'p', 2025)) },
      check: [g.length === 10, share(FIVE, 'm', 2018) < share(g7, 'm', 2018), share(FIVE, 'm', 2019) > share(g7, 'm', 2019), share(g, 'n', 2025) < share(g7, 'n', 2025), share(g.filter((c) => c !== 'CHN'), 'm', 2025) < share(g7, 'm', 2025)],
      lines: [{ name: 'G7', pts: YEARS.map((y) => [y, share(g7, 'm', y)]) }, { name: 'Original five BRICS', pts: YEARS.map((y) => [y, share(FIVE, 'm', y)]) }],
      chartTitle: 'BRICS and G7: share of world GDP (PPP)',
    };
  },
  asean: () => {
    const g = isoOf('asean'), eu = isoOf('european-union'), f = (n) => ({ n, kind: 'pct' }), f1 = (n) => ({ n, kind: 'pct1' });
    const sum = (list, s) => list.reduce((t, c) => t + at(c, s, 2025), 0), within = (c, s) => (100 * at(c, s, 2025)) / sum(g, s), grew = (c) => at(c, 'm', 2025) / at(c, 'm', 1990);
    return {
      facts: { count: { n: g.length, kind: 'int' }, ppl: { n: sum(g, 'p'), kind: 'people' }, eup: { n: sum(eu, 'p'), kind: 'people' }, m90: f1(share(g, 'm', 1990)), m25: f1(share(g, 'm', 2025)), jm: f1(share(['JPN'], 'm', 2025)), n25: f1(share(g, 'n', 2025)), jn: f1(share(['JPN'], 'n', 2025)), idp: f(within('IDN', 'p')), idm: f(within('IDN', 'm')), sgp: f1(within('SGP', 'p')), sgn: f(within('SGP', 'n')), vn: { n: grew('VNM'), kind: 'times' }, tlp: f1(within('TLS', 'p')), m97: f1(share(g, 'm', 1997)), m98: f1(share(g, 'm', 1998)) },
      check: [g.length === 11, g.includes('TLS'), sum(g, 'p') > 1.5 * sum(eu, 'p'), share(g, 'm', 2025) > 1.8 * share(['JPN'], 'm', 2025), share(g, 'n', 2025) < share(['JPN'], 'n', 2025), share(g, 'n', 2025) > 0.93 * share(['JPN'], 'n', 2025), g.filter((c) => grew(c) > grew('VNM')).length === 0, g.every((c) => c === 'TLS' || at(c, 'm', 2025) > at('TLS', 'm', 2025)), g.every((c) => c === 'IDN' || at(c, 'p', 2025) < at('IDN', 'p', 2025))],
      lines: [{ name: 'Share of world GDP (PPP)', pts: YEARS.map((y) => [y, share(g, 'm', y)]) }, { name: 'Share of world population', pts: YEARS.map((y) => [y, share(g, 'p', y)]) }],
      chartTitle: 'ASEAN members: share of world GDP and people',
    };
  },
};
export const analysisGroups = () => Object.keys(GROUPS);
export const groupAnalysis = (slug) => {
  if (!GROUPS[slug] || !getGroups().some((g) => g.slug === slug)) return null;
  const { check, ...rest } = GROUPS[slug]();
  return { slug, ...rest, checks: check, series: ['m', 'n', 'p'].map((s) => ({ key: s, ...longRun().series[s] })) };
};

// ---- Country pages and list guides ------------------------------------------------------
export const analysisCountries = () => Object.keys(COUNTRY_PAGES);
export const analysisGuides = () => Object.keys(GUIDE_PAGES);
const placeSpec = (kind, id) => (kind === 'countries' ? COUNTRY_PAGES : GUIDE_PAGES)[id];
// Share of France's electricity from nuclear plants, as the country page shows it (Ember).
const nuclear = () => {
  const t = currentValue('france', 'energy.electricity_generation_sources')?.value.items.find((i) => i.label === 'nuclear')?.text;
  const m = t?.match(/^([\d.]+)% .*\(2025\)$/);
  if (!m) throw new Error('analysis: no 2025 nuclear share for France, rewrite the text');
  return { n: Number(m[1]), kind: 'pct' };
};
export function placeAnalysis(kind, id) {
  const spec = placeSpec(kind, id);
  if (!spec) return null;
  const value = (ref) => evaluate(`${ref}:raw`, {}).n;
  const used = new Set([spec.chart[0], ...Object.values(spec.facts).flatMap((x) => [...x.matchAll(/\w+\.(\w)\.\d{4}/g)].map((m) => m[1]))]);
  return {
    id, chart: spec.chart,
    facts: Object.fromEntries(Object.entries(spec.facts).map(([k, x]) => [k, x === 'nuclear' ? nuclear() : evaluate(x, {})])),
    checks: spec.check(value, (key) => ranking(key).at(-1).entity.id, (key, n) => ranking(key)[n - 1].entity.id),
    series: [...used].map((s) => ({ key: s, ...longRun().series[s] })),
    also: (PLACE_SOURCES[id] ?? []).map(([name, url]) => ({ name, url })),
  };
}
export const entityOf = (iso) => (iso === 'WLD' ? null : getEntities().find((e) => e.iso3 === iso));

// Sources used in the words beyond the World Bank and OurAirports figures.
const FACTBOOK_CAPITALS = ['CIA World Factbook, final edition (capital city coordinates)', getSources().get('cia-factbook-final').url];
const IATA_CITIES = ['IATA and ATPCO, multi-airport city codes', 'https://www.iata.org/contentassets/c33c192da39a42fcac34cb5ac81fd2ea/ads_ab_2022_02-joint-iata-atpco-notification-ccd-list.pdf'];
const ALSO = {
  japan: [IATA_CITIES, FACTBOOK_CAPITALS],
  germany: [FACTBOOK_CAPITALS],
  greenland: [['Runway Girl Network, Qaqortoq airport opening', 'https://runwaygirlnetwork.com/2026/04/greenland-opens-qaqortoq-airport-in-south-greenland/'], ['Wikipedia, Narsarsuaq Airport', 'https://en.wikipedia.org/wiki/Narsarsuaq_Airport'], ['Visit Greenland, getting around', 'https://visitgreenland.com/plan-your-trip/how-to-get-around-in-greenland/']],
  brazil: [IATA_CITIES, ['World Bank, SP.POP.TOTL', 'https://data.worldbank.org/indicator/SP.POP.TOTL']],
  g20: [['Spanish foreign ministry, Spain and the G20', 'https://exteriores.gob.es/en/PoliticaExterior/Paginas/G20OCDE.aspx']],
  nato: [['NATO, consensus decision-making', 'https://www.nato.int/cps/en/natohq/topics_49178.htm']],
  asean: [['PBS News, East Timor joins ASEAN, October 2025', 'https://www.pbs.org/newshour/world/east-timor-joins-asean-in-blocs-first-expansion-since-the-1990s-on-opening-day-of-summit']],
  'north-korea-vs-south-korea': [['Goodkind and West, The North Korean Famine and Its Demographic Impact, 2001', 'https://econpapers.repec.org/RePEc:bla:popdev:v:27:y:2001:i:2:p:219-238']],
  'germany-vs-poland': [['Diplomatica, European Union members and join dates', 'https://diplomatica.io/groups/european-union/']],
};
export const alsoUsed = (id) => (ALSO[id] ?? []).map(([name, url]) => ({ name, url }));

// ---- Charts ----------------------------------------------------------------------------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
export const TITLES = {
  g: ['GDP per person', 'Purchasing power parity, constant 2021 international dollars'],
  m: ['Size of the economy', 'GDP at purchasing power parity, trillions of constant 2021 international dollars'],
  l: ['Life expectancy at birth', 'Years'],
  n: ['Size of the economy', 'GDP at market exchange rates, trillions of current US dollars'],
  p: ['Population', 'Millions of people'],
  o: ['People aged 65 and over', 'Percent of the population'],
  x: ['Exports', 'Goods and services sold abroad, percent of GDP'],
  c: ['Carbon dioxide per person', 'Tonnes a year emitted inside the country, land use left out'],
  f: ['Children per woman', 'Total fertility rate'],
  u: ['People living in cities', 'Percent of the population, as each country defines a city'],
  s: ['Money sent home from abroad', 'Personal remittances received, percent of GDP'],
  q: ['Income inequality', 'Gini index: 0 means everyone has the same income, 100 means one person has it all'],
  d: ['Extreme poverty', 'Percent of people living on less than $3.00 a day (2021 prices, purchasing power parity)'],
};
const AXIS = {
  n: [1e12, (v) => `$${Number(v.toFixed(1))}T`], p: [1e6, (v) => `${Math.round(v).toLocaleString('en-US')}M`], m: [1e12, (v) => `$${v.toFixed(0)}T`],
  g: [1, (v) => `$${Math.round(v).toLocaleString('en-US')}`], o: [1, (v) => `${Math.round(v)}%`], x: [1, (v) => `${Math.round(v)}%`], u: [1, (v) => `${Math.round(v)}%`], d: [1, (v) => `${Number(v.toFixed(1))}%`],
  c: [1, (v) => `${Number(v.toFixed(1))} t`], f: [1, (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 })], l: [1, (v) => String(Number(v.toFixed(1)))], q: [1, (v) => String(Number(v.toFixed(1)))], s: [1, (v) => `${Number(v.toFixed(1))}%`],
};
export const NAMES = { g: 'gdp-per-person', m: 'gdp', l: 'life-expectancy', n: 'gdp-market-rates', p: 'population', o: 'people-65-and-over', x: 'exports-share-of-gdp', c: 'co2-per-person', f: 'children-per-woman', d: 'extreme-poverty', u: 'urban-population', s: 'remittances', q: 'income-inequality' };
const PLACE_FILE = { economies: 'largest-economies', richest: 'richest-countries', populous: 'most-populous-countries', lifeexp: 'life-expectancy-by-country', poverty: 'poverty-by-country' };
const slugOf = (iso) => entityOf(iso)?.id ?? 'world';
export function placeChart(kind, id) {
  const spec = placeSpec(kind, id);
  if (!spec) return null;
  const [key, a, b] = spec.chart, s = longRun().series[key];
  const ys = [a, b].flatMap((iso) => Object.keys(s.values[iso])).sort();
  const what = [...new Set([PLACE_FILE[id], slugOf(a), slugOf(b), NAMES[key]].filter(Boolean))].join('-');
  return { path: `/media/charts/${what}-${ys[0]}-${ys.at(-1)}.svg`, width: 1000, height: 560, metric: key, from: ys[0], to: ys.at(-1), basedOn: `https://data.worldbank.org/indicator/${s.code}` };
}

export const pairChart = (slug) => {
  const p = PAIRS[slug];
  if (!p) return null;
  const { a, b } = getPair(slug);
  const s = longRun().series[p.chart], ys = Object.keys(s.values[a.iso3]).filter((y) => s.values[b.iso3][y] != null);
  return { path: `/media/charts/${slug}-${NAMES[p.chart]}-${ys[0]}-${ys.at(-1)}.svg`, width: 1000, height: 560, metric: p.chart, from: ys[0], to: ys.at(-1), basedOn: `https://data.worldbank.org/indicator/${s.code}` };
};
export const groupChart = (slug) => (GROUPS[slug] ? { path: `/media/charts/${slug}-share-of-world-economy-1990-2025.svg`, width: 1000, height: 560, basedOn: 'https://data.worldbank.org/indicator/NY.GDP.MKTP.PP.KD' } : null);

export function chartSvg({ slug, kind }) {
  if (kind === 'group') {
    const g = GROUPS[slug]();
    return lineChart({ title: g.chartTitle, sub: 'Percent of the world total, 1990 to 2025', lines: g.lines, fmt: (v) => `${Math.max(...g.lines.flatMap((l) => l.pts.map(([, y]) => y))) < 15 ? Number(v.toFixed(1)) : Math.round(v)}%`, source: `World Bank WDI (CC BY 4.0), updated ${longRun().series.m.updated}; members from Wikidata` });
  }
  if (kind === 'countries' || kind === 'guides') {
    const [key, a, b, base] = placeSpec(kind, slug).chart, s = longRun().series[key], small = key === 'p' && Math.max(...[a, b].flatMap((iso) => Object.values(s.values[iso]))) < 2e6;
    const [scale, fmt] = small ? [1, (v) => Math.round(v / 1000) ? `${Math.round(v / 1000)},000` : '0'] : AXIS[key];
    const lines = [a, b].map((iso) => ({ name: entityOf(iso)?.name ?? 'World average', pts: Object.entries(s.values[iso]).map(([y, v]) => [+y, v / scale]) }));
    const names = [a, b].map((iso) => entityOf(iso)?.name ?? 'the world');
    return lineChart({ title: `${names[0]} and ${names[1]}: ${TITLES[key][0].toLowerCase()}`.replace('gdp', 'GDP'), sub: small ? 'People' : TITLES[key][1], lines, fmt, base, source: `World Bank WDI, ${s.code}, updated ${s.updated} (${s.license_id === 'cc-by-4.0' ? 'CC BY 4.0' : 'third-party series'})` });
  }
  const { a, b } = getPair(slug), key = PAIRS[slug].chart, s = longRun().series[key];
  const scale = key === 'm' ? 1e12 : 1;
  const lines = [a, b].map((e) => ({ name: e.name, pts: Object.entries(s.values[e.iso3]).map(([y, v]) => [+y, v / scale]) }));
  const fmt = key === 'g' ? (v) => `$${Math.round(v).toLocaleString('en-US')}` : key === 'm' ? (v) => `$${v.toFixed(0)}T` : (v) => v.toFixed(0);
  return lineChart({ title: `${a.name} and ${b.name}: ${TITLES[key][0].toLowerCase().replace('gdp', 'GDP')}`, sub: TITLES[key][1], lines, fmt, base: key === 'l' ? 45 : 0, source: `World Bank WDI, ${s.code}, updated ${s.updated} (${getLicenses().get(s.license_id).id === 'cc-by-4.0' ? 'CC BY 4.0' : 'third-party series'})` });
}

export function lineChart({ title, sub, lines, fmt, base = 0, source }) {
  const W = 1000, H = 560, L = 84, R = 190, T = 112, B = 78;
  const xs = lines.flatMap((l) => l.pts.map(([x]) => x)), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const top = Math.max(...lines.flatMap((l) => l.pts.map(([, y]) => y)));
  const raw = (top - base) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw);
  const max = base + step * Math.ceil((top - base) / step);
  const X = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R), Y = (y) => T + (1 - (y - base) / (max - base)) * (H - T - B);
  const COLORS = ['#0e5a63', '#b4530b'];
  let g = '';
  for (let v = base; v <= max + 1e-9; v += step) g += `<line class="gr" x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="ax" x="${L - 10}" y="${(Y(v) + 5).toFixed(1)}" text-anchor="end">${esc(fmt(v))}</text>`;
  for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += x1 - x0 > 45 ? 10 : 5) g += `<text class="ax" x="${X(x).toFixed(1)}" y="${H - B + 24}" text-anchor="middle">${x}</text>`;
  // End labels, pushed apart when the lines finish close together.
  const ends = lines.map((l, i) => ({ i, l, y: Y(l.pts.at(-1)[1]) })).sort((p, q) => p.y - q.y);
  if (ends.length === 2 && ends[1].y - ends[0].y < 46) { const mid = (ends[0].y + ends[1].y) / 2; ends[0].y = mid - 23; ends[1].y = mid + 23; }
  for (const { i, l, y } of ends) {
    const words = l.name.split(' '), two = l.name.length > 18;
    const cut = two ? Math.ceil(words.length / 2) : words.length, x = W - R + 12;
    g += `<path d="M${l.pts.map(([px, py]) => `${X(px).toFixed(1)} ${Y(py).toFixed(1)}`).join('L')}" fill="none" stroke="${COLORS[i]}" stroke-width="3.5" stroke-linejoin="round"/>`;
    g += `<circle cx="${X(l.pts.at(-1)[0]).toFixed(1)}" cy="${Y(l.pts.at(-1)[1]).toFixed(1)}" r="5" fill="${COLORS[i]}"/>`;
    g += `<text class="lb" x="${x}" y="${(y - (two ? 8 : 0)).toFixed(1)}" fill="${COLORS[i]}">${esc(words.slice(0, cut).join(' '))}${two ? `<tspan x="${x}" dy="17">${esc(words.slice(cut).join(' '))}</tspan>` : ''}<tspan x="${x}" dy="18" class="vl">${esc(fmt(l.pts.at(-1)[1]))} (${l.pts.at(-1)[0]})</tspan></text>`;
  }
  const desc = `${lines.map((l) => `${l.name}: ${fmt(l.pts[0][1])} in ${l.pts[0][0]}, ${fmt(l.pts.at(-1)[1])} in ${l.pts.at(-1)[0]}`).join('. ')}. Source: ${source}.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}, ${x0} to ${x1}</title>
<desc id="d">${esc(desc)}</desc>
<style>.bg{fill:#f8f6f1}.bar{fill:#0e5a63}.h1{font:700 29px Georgia,"DejaVu Serif",serif;fill:#1a1d21}.sub{font:400 16px ${FONT};fill:#4a4f57}.ax{font:400 14px ${FONT};fill:#6f747c}.gr{stroke:#dcd8cf;stroke-width:1}.lb{font:700 15px ${FONT}}.vl{font-weight:400;fill:#33373d}.ft{font:400 12.5px ${FONT};fill:#6f747c}.brand{font:700 13px ${FONT};fill:#0e5a63}</style>
<rect class="bg" width="${W}" height="${H}"/><rect class="bar" width="${W}" height="7"/>
<text class="h1" x="32" y="50">${esc(title)}</text>
<text class="sub" x="32" y="78">${esc(sub)}</text>
${g}
<text class="ft" x="32" y="${H - 18}">${esc(source)}. Chart CC BY 4.0.</text>
<text class="brand" x="${W - 32}" y="${H - 18}" text-anchor="end">diplomatica.io</text>
</svg>
`;
}

// Every chart, for /media/charts/ and the image sitemap.
export const analysisCharts = () => [
  ...analysisPairs().map((slug) => ({ slug, kind: 'pair', img: pairChart(slug) })),
  ...analysisGroups().map((slug) => ({ slug, kind: 'group', img: groupChart(slug) })),
  ...analysisCountries().map((slug) => ({ slug, kind: 'countries', img: placeChart('countries', slug) })),
  ...analysisGuides().map((slug) => ({ slug, kind: 'guides', img: placeChart('guides', slug) })),
];
export const wdiSource = () => ({ ...getSources().get('wb-wdi'), retrieved: longRun().retrieved_at });
