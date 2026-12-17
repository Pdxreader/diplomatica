// Data for the "list" guides: answer pages for common searches, such as the largest
// economies, the most populous countries or the landlocked countries. Every row and
// every number in the prose is read from cited observations (current_value view), so
// the pages match the country pages, the rankings and the API. Text lives in
// src/i18n/guides/lists/{lang}.js; tests/list-guides.test.mjs checks that the prose
// still matches the data.
import { getEntities, getEntity, currentValue, ranking, rankOf, nameIn } from './data.js';
import { placeName } from '../i18n/names.js';
import { strings } from '../i18n/strings/index.js';
import { num, usd, list } from '../i18n/format.js';
import { guideStrings } from '../i18n/guides.js';
import { CONTINENTS, sourceOf } from './guides-data.js';
import { LIST_PATHS, LIST_ORDER, LIST_CARDS } from './list-guide-paths.js';
import { holidayYears, holidaysFor } from './holidays.js';
import { localeOf } from '../i18n/locales.js';

export { LIST_PATHS, LIST_ORDER, LIST_CARDS };

const KM2_TO_MI2 = 0.386102;
const KM_TO_MI = 0.621371;
const TOP = 20;

// Names: row names as in tables; sentence names (English "the United States").
const rowName = (e, lang) => (lang === 'en' ? e.name : placeName(e, lang));
const sentName = (e, lang) => (lang === 'en' ? nameIn(e) : placeName(e, lang));

// ---- Shared readers ----
const pop = (e) => currentValue(e.id, 'people.population');
// Total area in sq km. The Factbook rounds the Holy See's total to 0, so its land area
// (0.44 sq km) is used where the total is 0.
export function areaOf(e) {
  const obs = currentValue(e.id, 'geography.area');
  if (!obs) return null;
  if (obs.value_num > 0) return { n: obs.value_num, obs };
  const land = obs.value?.items?.find((i) => i.label === 'land')?.text?.match(/([\d.,]+)\s*sq km/);
  return land ? { n: Number(land[1].replace(/,/g, '')), obs } : null;
}
// Land area only (the Factbook's "land" line), for the United States vs China question.
export function landAreaOf(e) {
  const obs = currentValue(e.id, 'geography.area');
  const m = obs?.value?.items?.find((i) => i.label === 'land')?.text?.match(/([\d.,]+)\s*(million)?\s*sq km/);
  return m ? Number(m[1].replace(/,/g, '')) * (m[2] ? 1e6 : 1) : null;
}
export const continentOf = (e) => CONTINENTS.find((c) => c.regions.includes(e.region))?.id ?? null;
// Standard UTC offsets (in minutes) of every IANA zone listed for a country.
export function offsetsOf(e) {
  const obs = currentValue(e.id, 'travel.time_zones');
  const mins = (obs?.value?.list ?? []).map((s) => s.match(/UTC([+-−])(\d\d):(\d\d)/)).filter(Boolean)
    .map((m) => (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3])));
  return { obs, mins: [...new Set(mins)].sort((a, b) => a - b) };
}
export const isLandlocked = (e) => /landlocked/i.test(JSON.stringify(currentValue(e.id, 'geography.coastline')?.value ?? ''));
export const isDoublyLandlocked = (e) => /doubly landlocked/i.test(JSON.stringify(currentValue(e.id, 'geography.coastline')?.value ?? ''));
const world = () => getEntities().find((e) => e.kind === 'world');
const world_ = world;
const sovereign = () => getEntities().filter((e) => e.kind === 'sovereign');

// ---- The guides: raw rows and the facts their prose states ----
// Each returns { tables: [{ id, cols, rows }], facts, rankKeys, related }.
// A row is { e, rank, cells: { col: { n, obs, rank } } }.
const cell = (e, key) => { const obs = currentValue(e.id, key); return obs ? { n: obs.value_num, obs, rank: rankOf(e.id, key)?.rank } : null; };

export const LIST_DATA = {
  economies: () => {
    const r = ranking('economy.gdp_nominal');
    const p = ranking('economy.gdp_ppp');
    return {
      tables: [{ id: 'top', cols: ['rank', 'country', 'gdp', 'ppp', 'pcNominal'], rows: r.slice(0, TOP).map((x) => ({ e: x.entity, rank: x.rank, cells: { gdp: { n: x.obs.value_num, obs: x.obs }, ppp: cell(x.entity, 'economy.gdp_ppp'), pcNominal: cell(x.entity, 'economy.gdp_per_capita_nominal') } })) }],
      facts: { top: r.slice(0, 3), pppTop: p[0], trillion: r.filter((x) => x.obs.value_num >= 1e12), world: currentValue(world().id, 'economy.gdp_nominal') },
      rankKeys: ['economy.gdp_nominal', 'economy.gdp_ppp'],
      related: ['gdp', 'richest', 'populous'],
    };
  },
  richest: () => {
    const r = ranking('economy.gdp_per_capita_ppp');
    const nominal = ranking('economy.gdp_per_capita_nominal');
    const big = r.find((x) => (pop(x.entity)?.value_num ?? 0) > 1e6);
    return {
      tables: [{ id: 'top', cols: ['rank', 'country', 'pcPpp', 'pcNominal', 'population'], rows: r.slice(0, TOP).map((x) => ({ e: x.entity, rank: x.rank, cells: { pcPpp: { n: x.obs.value_num, obs: x.obs }, pcNominal: cell(x.entity, 'economy.gdp_per_capita_nominal'), population: cell(x.entity, 'people.population') } })) }],
      facts: { top: r.slice(0, 3), big, nominalTop: nominal[0], us: r.find((x) => x.entity.id === 'united-states'), poorest: r[r.length - 1] },
      rankKeys: ['economy.gdp_per_capita_ppp', 'economy.gdp_per_capita_nominal'],
      related: ['gdp', 'economies', 'lifeexp'],
    };
  },
  populous: () => {
    const r = ranking('people.population');
    return {
      tables: [{ id: 'top', cols: ['rank', 'country', 'population', 'density', 'source'], rows: r.slice(0, TOP).map((x) => ({ e: x.entity, rank: x.rank, cells: { population: { n: x.obs.value_num, obs: x.obs }, density: cell(x.entity, 'derived.population_density'), source: { obs: x.obs } } })) }],
      facts: { top: r.slice(0, 3), over100m: r.filter((x) => x.obs.value_num >= 1e8), least: r[r.length - 1], world: currentValue(world().id, 'people.population') },
      rankKeys: ['people.population', 'derived.population_density'],
      related: ['population', 'largest', 'continents'],
    };
  },
  largest: () => {
    const r = sovereign().map((e) => ({ e, a: areaOf(e) })).filter((x) => x.a).sort((a, b) => b.a.n - a.a.n);
    const w = currentValue(world().id, 'geography.area');
    const worldLand = landAreaOf(world());
    const us = getEntity('united-states'), cn = getEntity('china');
    return {
      tables: [{ id: 'top', cols: ['rank', 'country', 'area', 'areaMi', 'population'], rows: r.slice(0, TOP).map((x, i) => ({ e: x.e, rank: i + 1, cells: { area: { n: x.a.n, obs: x.a.obs }, areaMi: { n: x.a.n * KM2_TO_MI2, obs: x.a.obs }, population: cell(x.e, 'people.population') } })) }],
      facts: {
        top: r.slice(0, 3), over1m: r.filter((x) => x.a.n >= 1e6), worldLand, worldObs: w,
        us: { e: us, total: areaOf(us).n, land: landAreaOf(us) }, cn: { e: cn, total: areaOf(cn).n, land: landAreaOf(cn) },
      },
      rankKeys: ['geography.area', 'derived.population_density'],
      related: ['smallest', 'continents', 'populous'],
    };
  },
  smallest: () => {
    const r = sovereign().map((e) => ({ e, a: areaOf(e) })).filter((x) => x.a).sort((a, b) => a.a.n - b.a.n);
    const pr = ranking('people.population');
    // The smallest country on each continent that has countries.
    const byContinent = CONTINENTS.map((c) => ({ id: c.id, x: r.find((x) => continentOf(x.e) === c.id) })).filter((c) => c.x);
    return {
      tables: [{ id: 'top', cols: ['rank', 'country', 'area', 'areaMi', 'population'], rows: r.slice(0, TOP).map((x, i) => ({ e: x.e, rank: i + 1, cells: { area: { n: x.a.n, obs: x.a.obs }, areaMi: { n: x.a.n * KM2_TO_MI2, obs: x.a.obs }, population: cell(x.e, 'people.population') } })) }],
      facts: { top: r.slice(0, 5).map((x) => ({ e: x.e, n: x.a.n, pop: pop(x.e) })), byContinent, least: pr.slice(-3).reverse() },
      rankKeys: ['geography.area', 'people.population'],
      related: ['largest', 'populous', 'continents'],
    };
  },
  landlocked: () => {
    const rows = sovereign().filter(isLandlocked).map((e) => ({ e, a: areaOf(e), c: continentOf(e) })).sort((a, b) => (b.a?.n ?? 0) - (a.a?.n ?? 0));
    const counts = CONTINENTS.map((c) => ({ id: c.id, rows: rows.filter((r) => r.c === c.id) })).filter((c) => c.rows.length);
    const byPop = [...rows].sort((a, b) => (pop(b.e)?.value_num ?? 0) - (pop(a.e)?.value_num ?? 0));
    return {
      tables: [{ id: 'all', cols: ['rank', 'country', 'continent', 'area', 'population'], rows: rows.map((x, i) => ({ e: x.e, rank: i + 1, doubly: isDoublyLandlocked(x.e), cells: { continent: { id: x.c }, area: { n: x.a?.n, obs: x.a?.obs }, population: cell(x.e, 'people.population') } })) }],
      facts: { count: rows.length, sov: sovereign().length, counts, largest: rows[0], mostPop: byPop[0], doubly: rows.filter((r) => isDoublyLandlocked(r.e)), caspian: ['kazakhstan', 'turkmenistan', 'azerbaijan'].map(getEntity).filter((e) => e && isLandlocked(e)) },
      rankKeys: ['geography.area'],
      related: ['continents', 'largest', 'smallest'],
    };
  },
  timezones: () => {
    const r = ranking('travel.time_zone_count');
    const multi = r.filter((x) => x.obs.value_num >= 2);
    return {
      tables: [{ id: 'top', cols: ['rank', 'country', 'zones', 'offsets'], rows: multi.map((x) => ({ e: x.entity, rank: x.rank, cells: { zones: { n: x.obs.value_num, obs: x.obs }, offsets: { mins: offsetsOf(x.entity).mins, obs: offsetsOf(x.entity).obs } } })) }],
      facts: { top: r[0], multi, one: r.filter((x) => x.obs.value_num === 1), us: r.find((x) => x.entity.id === 'united-states'), cn: r.find((x) => x.entity.id === 'china'), in: getEntity('india') },
      rankKeys: ['travel.time_zone_count'],
      related: ['dst', 'capitals', 'largest', 'continents'],
    };
  },
  lifeexp: () => {
    const r = ranking('people.life_expectancy');
    const row = (x) => ({ e: x.entity, rank: x.rank, cells: { years: { n: x.obs.value_num, obs: x.obs }, source: { obs: x.obs } } });
    return {
      tables: [
        { id: 'highest', cols: ['rank', 'country', 'years', 'source'], rows: r.slice(0, TOP).map(row) },
        { id: 'lowest', cols: ['rank', 'country', 'years', 'source'], rows: r.slice(-TOP).map(row) },
      ],
      facts: { top: r[0], big: r.filter((x, i, all) => (pop(x.entity)?.value_num ?? 0) > 5e7 && x.obs.value_num === all.find((y) => (pop(y.entity)?.value_num ?? 0) > 5e7).obs.value_num), bottom: r[r.length - 1], count: r.length, us: r.find((x) => x.entity.id === 'united-states'), world: currentValue(world().id, 'people.life_expectancy') },
      rankKeys: ['people.life_expectancy'],
      related: ['richest', 'populous', 'population'],
    };
  },
  easter: () => {
    const { year, western, orthodox } = easterYear();
    const rows = (dates) => {
      const out = [];
      for (const [id, years] of holidayYears()) {
        const y = years.get(String(year));
        const e = getEntity(id);
        if (!y || !e) continue;
        const cells = {};
        for (const [col, d] of Object.entries(dates)) {
          const hit = y.rows.find((r) => r.date === d && r.names.some(isEasterName));
          if (hit) cells[col] = { d, obs: y.obs, names: hit.names.filter(isEasterName) };
        }
        const days = ['thu', 'fri', 'mon', 'tue'].filter((c) => cells[c]).length;
        // Easter Sunday alone is left out: it is a day off almost everywhere anyway.
        if (!days) continue;
        out.push({ e, days, cells: { ...cells, calendar: { id, year, obs: y.obs } } });
      }
      out.sort((a, b) => b.days - a.days || (pop(b.e)?.value_num ?? 0) - (pop(a.e)?.value_num ?? 0));
      return out.map((r, i) => ({ ...r, rank: i + 1 }));
    };
    const w = rows(western), o = rows(orthodox);
    const has = (rs, col) => rs.filter((r) => r.cells[col]);
    const sov = (rs) => rs.filter((r) => r.e.kind === 'sovereign');
    const four = sov(w).filter((r) => r.cells.fri && r.cells.mon);
    return {
      tables: [
        { id: 'western', cols: ['rank', 'country', 'thu', 'fri', 'mon', 'calendar'], rows: w },
        { id: 'orthodox', cols: ['rank', 'country', 'thu', 'fri', 'mon', 'calendar'], rows: o },
      ],
      facts: {
        year, western, orthodox,
        fri: sov(has(w, 'fri')), mon: sov(has(w, 'mon')), thu: sov(has(w, 'thu')), four, orth: sov(o).filter((r) => r.cells.fri || r.cells.mon),
        both: sov(o).filter((r) => w.some((x) => x.e.id === r.e.id)),
        uk: w.find((r) => r.e.id === 'united-kingdom'), us: getEntity('united-states'), usHas: w.some((r) => r.e.id === 'united-states'),
        de: w.find((r) => r.e.id === 'germany'), gr: o.find((r) => r.e.id === 'greece'),
        sovCount: sov(w).length,
        arab: [...new Map([...w, ...o].filter((r) => ARAB_LEAGUE.includes(r.e.id)).map((r) => [r.e.id, r])).values()],
      },
      rankKeys: ['travel.public_holiday_count'],
      related: ['mostholidays', 'timezones', 'continents'],
    };
  },
  mostholidays: () => {
    const r = ranking('travel.public_holiday_count');
    const row = (x) => ({ e: x.entity, rank: x.rank, cells: { holidays: { n: x.obs.value_num, obs: x.obs }, calendar: { id: x.entity.id, year: x.obs.period, obs: x.obs } } });
    const vals = r.map((x) => x.obs.value_num).sort((a, b) => a - b);
    const find = (id) => r.find((x) => x.entity.id === id);
    return {
      tables: [
        { id: 'most', cols: ['rank', 'country', 'holidays', 'calendar'], rows: r.slice(0, TOP).map(row) },
        { id: 'fewest', cols: ['rank', 'country', 'holidays', 'calendar'], rows: r.slice(-TOP).map(row) },
      ],
      facts: {
        top: r.slice(0, 3), bottom: r[r.length - 1], count: r.length, year: r[0].obs.period,
        median: vals[Math.floor(vals.length / 2)], us: find('united-states'), uk: find('united-kingdom'), in: find('india'), jp: find('japan'), cn: find('china'), ca: find('canada'), fr: find('france'), de: find('germany'), es: find('spain'), br: find('brazil'), kr: find('south-korea'), sa: find('saudi-arabia'), eg: find('egypt'), mx: find('mexico'),
      },
      rankKeys: ['travel.public_holiday_count'],
      related: ['easter', 'timezones', 'continents'],
    };
  },
  coastline: () => {
    const all = ranking('geography.coastline');
    const r = all.filter((x) => x.obs.value_num > 0);
    const world = currentValue(world_().id, 'geography.coastline');
    const find = (id) => r.find((x) => x.entity.id === id);
    return {
      tables: [{ id: 'top', cols: ['rank', 'country', 'coast', 'coastMi', 'area'], rows: r.slice(0, TOP).map((x) => ({ e: x.entity, rank: x.rank, cells: { coast: { n: x.obs.value_num, obs: x.obs }, coastMi: { n: x.obs.value_num * KM_TO_MI, obs: x.obs }, area: { n: areaOf(x.entity)?.n, obs: areaOf(x.entity)?.obs } } })) }],
      facts: {
        top: r.slice(0, 3), shortest: r[r.length - 1], world, none: sovereign().filter(isLandlocked).length, sov: all.length,
        us: find('united-states'), au: find('australia'), uk: find('united-kingdom'), fr: find('france'), jp: find('japan'), cn: find('china'), br: find('brazil'), kr: find('south-korea'), eg: find('egypt'), over10k: r.filter((x) => x.obs.value_num >= 10000),
      },
      rankKeys: ['geography.coastline'],
      related: ['landlocked', 'largest', 'smallest'],
    };
  },
  poverty: () => {
    const r = ranking('economy.extreme_poverty');
    const row = (x) => ({ e: x.entity, rank: x.rank, cells: { poverty: { n: x.obs.value_num, obs: x.obs }, population: cell(x.entity, 'people.population') } });
    const big = ranking('people.population').slice(0, 10).map((p) => r.find((x) => x.entity.id === p.entity.id)).filter(Boolean);
    const find = (id) => r.find((x) => x.entity.id === id);
    return {
      tables: [
        { id: 'highest', cols: ['rank', 'country', 'poverty', 'population'], rows: r.slice(0, TOP).map(row) },
        { id: 'big', cols: ['rank', 'country', 'poverty', 'population'], rows: big.map(row) },
      ],
      facts: {
        top: r.slice(0, 3), count: r.length, half: r.filter((x) => x.obs.value_num >= 50), under1: r.filter((x) => x.obs.value_num < 1),
        top20Africa: r.slice(0, TOP).filter((x) => continentOf(x.entity) === 'africa').length,
        in: find('india'), ng: find('nigeria'), us: find('united-states'), cn: find('china'),
        years: [...new Set(r.map((x) => Number(x.obs.period)))].sort((a, b) => a - b),
      },
      rankKeys: ['economy.extreme_poverty', 'economy.gini'],
      related: ['richest', 'lifeexp', 'economies'],
    };
  },
  dst: () => {
    const all = getEntities().map((e) => ({ e, d: dstOf(e) })).filter((x) => x.d);
    const byPop = (a, b) => (pop(b.e)?.value_num ?? 0) - (pop(a.e)?.value_num ?? 0);
    const change = all.filter((x) => x.d.status !== 'no').sort(byPop);
    const none = all.filter((x) => x.d.status === 'no' && x.e.kind === 'sovereign').sort(byPop);
    const sov = (rs) => rs.filter((x) => x.e.kind === 'sovereign');
    const find = (id) => all.find((x) => x.e.id === id);
    const worldPop = currentValue(world().id, 'people.population');
    const changePop = change.reduce((s, x) => s + (pop(x.e)?.value_num ?? 0), 0);
    const counts = CONTINENTS.map((c) => ({ id: c.id, rows: sov(change).filter((x) => continentOf(x.e) === c.id) })).filter((c) => c.rows.length);
    const eu = find('france').d, us = find('united-states').d;
    return {
      tables: [
        { id: 'change', cols: ['rank', 'country', 'fwd', 'back', 'where'], rows: change.map((x, i) => ({ e: x.e, rank: i + 1, cells: { fwd: x.d.fwd && { d: x.d.fwd, obs: x.d.obs }, back: x.d.back && { d: x.d.back, obs: x.d.obs }, where: { part: x.d.status === 'part', obs: x.d.obs } } })) },
        { id: 'none', cols: ['rank', 'country', 'offsets', 'population'], rows: none.slice(0, TOP).map((x, i) => ({ e: x.e, rank: i + 1, cells: { offsets: { mins: offsetsOf(x.e).mins, obs: offsetsOf(x.e).obs }, population: cell(x.e, 'people.population') } })) },
      ],
      facts: {
        year: Number(eu.fwd.slice(0, 4)), asOf: eu.obs.as_of, release: eu.obs.release, eu, us,
        au: find('australia').d, nz: find('new-zealand').d, cl: find('chile').d, eg: find('egypt').d, il: find('israel').d, lb: find('lebanon').d, mx: find('mexico').d,
        yes: sov(change).filter((x) => x.d.status === 'yes'), part: sov(change).filter((x) => x.d.status === 'part'), sovNo: none, sovCount: sov(all).length,
        south: sov(change).filter((x) => x.d.back && x.d.fwd && x.d.back < x.d.fwd), oneWay: change.filter((x) => !x.d.fwd || !x.d.back),
        counts, noShare: 1 - changePop / worldPop.value_num, worldPop,
        bigNone: none.slice(0, 6), status: (id) => find(id)?.d.status,
      },
      rankKeys: ['travel.time_zone_count'],
      related: ['timezones', 'mostholidays', 'continents'],
    };
  },
};

// Members of the Arab League, for the Arabic page's Easter question.
const ARAB_LEAGUE = ['algeria', 'bahrain', 'comoros', 'djibouti', 'egypt', 'iraq', 'jordan', 'kuwait', 'lebanon', 'libya', 'mauritania', 'morocco', 'oman', 'qatar', 'saudi-arabia', 'somalia', 'sudan', 'syria', 'tunisia', 'united-arab-emirates', 'yemen', 'west-bank', 'gaza-strip'];

// ---- Easter: the next Easter (Western and Orthodox) and its holiday dates ----
// Western Easter Sunday by the anonymous Gregorian algorithm; Orthodox by the Julian
// (Meeus) algorithm, moved to the Gregorian calendar (+13 days, 1900-2099).
export function westernEaster(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, month - 1, day));
}
export function orthodoxEaster(y) {
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
  return new Date(Date.UTC(y, month - 1, day + 13));
}
const iso = (d) => d.toISOString().slice(0, 10);
const plus = (d, n) => iso(new Date(d.getTime() + n * 864e5));
const weekOf = (sun) => ({ thu: plus(sun, -3), fri: plus(sun, -2), sat: plus(sun, -1), sun: iso(sun), mon: plus(sun, 1), tue: plus(sun, 2) });
// Holiday names that belong to Easter (not "Holy Father" or "Holy Trinity").
export const isEasterName = (n) => /easter|good friday|maundy|holy (thursday|saturday)|day after good friday/i.test(n) && !/\(observed\)/i.test(n);
// The first year with holiday data whose Western Easter Sunday has not passed yet.
export function easterYear(today = new Date()) {
  const years = [...new Set([...holidayYears().values()].flatMap((m) => [...m.keys()]))].map(Number).sort((a, b) => a - b);
  const year = years.find((y) => westernEaster(y) >= new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))) ?? years.at(-1);
  const w = weekOf(westernEaster(year)), o = weekOf(orthodoxEaster(year));
  return { year, western: { thu: w.thu, fri: w.fri, mon: w.mon, tue: w.tue, sun: w.sun }, orthodox: { thu: o.thu, fri: o.fri, mon: o.mon, tue: o.tue, sun: o.sun } };
}
// "26 March" in the page's language.
export const dayMonth = (lang, isoDate) => new Intl.DateTimeFormat(localeOf(lang).intl, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));
export const weekdayDate = (lang, isoDate) => new Intl.DateTimeFormat(localeOf(lang).intl, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));

// ---- Daylight saving time: read from the IANA tz rows (travel.daylight_saving) ----
// The text is written by scripts/refresh/time_holidays.py in a fixed form: "No. ...", or
// "Yes[ in parts of the country (...)]. Clocks next go forward 1 hour on 28 March 2027
// and go back 1 hour on 31 October 2027." Dates are local, for the 12 months after as_of.
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function dstOf(e) {
  const obs = currentValue(e.id, 'travel.daylight_saving');
  const t = obs?.value?.text;
  if (!t) return null;
  if (/^No\b/.test(t)) return { status: 'no', obs };
  const at = (dir) => {
    const m = t.match(new RegExp(`go ${dir} (\\d+ hours?|30 minutes) on (\\d{1,2}) ([A-Z][a-z]+) (\\d{4})`));
    if (!m) return null;
    const mo = EN_MONTHS.indexOf(m[3]) + 1;
    return mo ? `${m[4]}-${String(mo).padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
  };
  return { status: /^Yes in parts/.test(t) ? 'part' : 'yes', fwd: at('forward'), back: at('back'), obs };
}
// "28 March 2027" in the page's language.
export const fullDate = (lang, isoDate) => new Intl.DateTimeFormat(localeOf(lang).intl, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));

// ---- The context object for a guide's prose (x), in a language ----
// Names are already in the language, numbers already formatted.
const unitText = (lang, unit, n, digits) => {
  const t = num(lang, n, digits);
  if (lang === 'en') return { 'sq km': `${t} sq km`, years: `${t} years`, 'sq mi': `${t} sq mi`, mi: `${t} miles` }[unit] ?? `${t} ${unit}`;
  if (unit === 'sq mi') return `${t} mi²`;
  if (unit === 'mi') return `${t} mi`;
  return strings(lang).units[unit]?.(t, n) ?? `${t} ${unit}`;
};
export const pctText = (lang, v, digits = 1) => `${num(lang, v, digits)}${lang === 'fr' || lang === 'de' ? '\u00a0%' : '%'}`;
export const fmtArea = (lang, n) => unitText(lang, 'sq km', n, n < 10 ? 2 : 0);
export const fmtAreaMi = (lang, n) => unitText(lang, 'sq mi', n, n < 10 ? 2 : 0);
export const fmtYears = (lang, n) => unitText(lang, 'years', n, 1);
const pctOf = (lang, a, b) => `${num(lang, (a / b) * 100, 1)}%`.replace(/^(.*)%$/, (m) => (lang === 'fr' || lang === 'de' ? m.replace('%', ' %') : m));
export const fmtOffset = (mins) => {
  const s = mins < 0 ? '−' : '+';
  const a = Math.abs(mins), h = Math.floor(a / 60), m = a % 60;
  return `UTC${s}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
};

export function listContext(key, lang) {
  const d = LIST_DATA[key]();
  const F = d.facts;
  const n0 = (v) => num(lang, v, 0);
  const nm = (e) => sentName(e, lang);
  const names = (rows, f = (x) => x.entity ?? x.e) => list(lang, rows.map((x) => nm(f(x))));
  const C = (id) => continentName(lang, id);
  const x = {
    economies: () => ({
      n1: nm(F.top[0].entity), v1: usd(lang, F.top[0].obs.value_num), y1: F.top[0].obs.period,
      n2: nm(F.top[1].entity), v2: usd(lang, F.top[1].obs.value_num), n3: nm(F.top[2].entity), v3: usd(lang, F.top[2].obs.value_num),
      pppTop: nm(F.pppTop.entity), pppV: usd(lang, F.pppTop.obs.value_num), pppY: F.pppTop.obs.period,
      trillion: n0(F.trillion.length), trillionList: names(F.trillion),
      worldV: usd(lang, F.world.value_num), worldY: F.world.period,
    }),
    richest: () => ({
      n1: nm(F.top[0].entity), v1: usd(lang, F.top[0].obs.value_num), y1: F.top[0].obs.period, n2: nm(F.top[1].entity), n3: nm(F.top[2].entity),
      big: nm(F.big.entity), bigV: usd(lang, F.big.obs.value_num), bigRank: n0(F.big.rank),
      nn1: nm(F.nominalTop.entity), nv1: usd(lang, F.nominalTop.obs.value_num), ny1: F.nominalTop.obs.period,
      us: nm(F.us.entity), usRank: n0(F.us.rank), usV: usd(lang, F.us.obs.value_num), usY: F.us.obs.period,
      poorest: nm(F.poorest.entity), poorestV: usd(lang, F.poorest.obs.value_num), poorestY: F.poorest.obs.period,
    }),
    populous: () => ({
      n1: nm(F.top[0].entity), v1: n0(F.top[0].obs.value_num), y1: F.top[0].obs.period, s1: sourceOf(F.top[0].obs).short,
      n2: nm(F.top[1].entity), v2: n0(F.top[1].obs.value_num), n3: nm(F.top[2].entity), v3: n0(F.top[2].obs.value_num),
      over100m: n0(F.over100m.length), over100mList: names(F.over100m),
      least: nm(F.least.entity), leastV: n0(F.least.obs.value_num), leastY: F.least.obs.period,
      worldV: n0(F.world.value_num), worldY: F.world.period,
    }),
    largest: () => ({
      n1: nm(F.top[0].e), v1: fmtArea(lang, F.top[0].a.n), v1mi: fmtAreaMi(lang, F.top[0].a.n * KM2_TO_MI2), share: pctOf(lang, F.top[0].a.n, F.worldLand),
      ratio: num(lang, F.top[0].a.n / F.top[1].a.n, 1), n2: nm(F.top[1].e), v2: fmtArea(lang, F.top[1].a.n), n3: nm(F.top[2].e), v3: fmtArea(lang, F.top[2].a.n),
      over1m: n0(F.over1m.length),
      us: nm(F.us.e), usV: fmtArea(lang, F.us.total), usLand: fmtArea(lang, F.us.land), cn: nm(F.cn.e), cnV: fmtArea(lang, F.cn.total), cnLand: fmtArea(lang, F.cn.land),
    }),
    smallest: () => ({
      n1: nm(F.top[0].e), v1: fmtArea(lang, F.top[0].n), p1: n0(F.top[0].pop?.value_num), p1y: F.top[0].pop?.period,
      top5: list(lang, F.top.map((t) => `${nm(t.e)} (${fmtArea(lang, t.n)})`)),
      byContinent: F.byContinent.map((c) => `${C(c.id)}: ${nm(c.x.e)}`).join({ zh: '；', ja: '；', ar: '؛ ' }[lang] ?? '; '),
      least: list(lang, F.least.map((t) => `${nm(t.entity)} (${n0(t.obs.value_num)})`)), leastY: F.least[0].obs.period,
    }),
    landlocked: () => ({
      count: n0(F.count), sov: n0(F.sov),
      counts: list(lang, F.counts.map((c) => `${C(c.id)} ${n0(c.rows.length)}`)),
      largest: nm(F.largest.e), largestV: fmtArea(lang, F.largest.a.n),
      mostPop: nm(F.mostPop.e), mostPopV: n0(pop(F.mostPop.e)?.value_num), mostPopY: pop(F.mostPop.e)?.period,
      doubly: list(lang, F.doubly.map((r) => nm(r.e))),
      sa: list(lang, (F.counts.find((c) => c.id === 'south-america')?.rows ?? []).map((r) => nm(r.e))),
      caspian: list(lang, F.caspian.map(nm)),
    }),
    timezones: () => ({
      n1: nm(F.top.entity), c1: n0(F.top.obs.value_num), multi: n0(F.multi.length), one: n0(F.one.length),
      us: nm(F.us.entity), usC: n0(F.us.obs.value_num), cn: nm(F.cn.entity), cnC: n0(F.cn.obs.value_num), in: nm(F.in),
      release: F.top.obs.release ?? 'IANA tz database',
    }),
    lifeexp: () => ({
      n1: nm(F.top.entity), v1: fmtYears(lang, F.top.obs.value_num), y1: F.top.obs.period, s1: sourceOf(F.top.obs).short,
      big: names(F.big), bigV: fmtYears(lang, F.big[0].obs.value_num),
      low: nm(F.bottom.entity), lowV: fmtYears(lang, F.bottom.obs.value_num), lowY: F.bottom.obs.period,
      gap: num(lang, F.top.obs.value_num - F.bottom.obs.value_num, 0), count: n0(F.count),
      us: nm(F.us.entity), usRank: n0(F.us.rank), usV: fmtYears(lang, F.us.obs.value_num), usY: F.us.obs.period,
      worldV: fmtYears(lang, F.world.value_num), worldY: F.world.period,
    }),
    easter: () => {
      const wd = (d) => weekdayDate(lang, d), dm = (d) => dayMonth(lang, d);
      const top = (rows, n = 6) => list(lang, [...rows].sort((a, b) => (pop(b.e)?.value_num ?? 0) - (pop(a.e)?.value_num ?? 0)).slice(0, n).map((r) => nm(r.e)));
      return {
        year: String(F.year), sun: wd(F.western.sun), thu: dm(F.western.thu), fri: dm(F.western.fri), mon: dm(F.western.mon),
        oSun: wd(F.orthodox.sun), oFri: dm(F.orthodox.fri), oMon: dm(F.orthodox.mon),
        friN: n0(F.fri.length), monN: n0(F.mon.length), thuN: n0(F.thu.length), fourN: n0(F.four.length), sovCount: n0(F.sovCount),
        fourEx: top(F.four), thuEx: top(F.thu), arab: names(F.arab, (r) => r.e), orth: names(F.orth, (r) => r.e), both: names(F.both, (r) => r.e),
        uk: nm(F.uk.e), us: nm(F.us), de: nm(F.de.e), gr: nm(F.gr.e),
      };
    },
    mostholidays: () => ({
      n1: nm(F.top[0].entity), c1: n0(F.top[0].obs.value_num), n2: nm(F.top[1].entity), c2: n0(F.top[1].obs.value_num), n3: nm(F.top[2].entity), c3: n0(F.top[2].obs.value_num),
      year: F.year, low: nm(F.bottom.entity), lowC: n0(F.bottom.obs.value_num), median: n0(F.median), count: n0(F.count),
      us: nm(F.us.entity), usC: n0(F.us.obs.value_num), usRank: n0(F.us.rank), uk: nm(F.uk.entity), ukC: n0(F.uk.obs.value_num),
      in: nm(F.in.entity), inC: n0(F.in.obs.value_num), jp: nm(F.jp.entity), jpC: n0(F.jp.obs.value_num), cn: nm(F.cn.entity), cnC: n0(F.cn.obs.value_num),
      ca: nm(F.ca.entity), caC: n0(F.ca.obs.value_num),
      frC: n0(F.fr.obs.value_num), deC: n0(F.de.obs.value_num), esC: n0(F.es.obs.value_num), brC: n0(F.br.obs.value_num), krC: n0(F.kr.obs.value_num), saC: n0(F.sa.obs.value_num), egC: n0(F.eg.obs.value_num), mxC: n0(F.mx.obs.value_num),
    }),
    coastline: () => ({
      n1: nm(F.top[0].entity), v1: unitText(lang, 'km', F.top[0].obs.value_num, 0), v1mi: unitText(lang, 'mi', F.top[0].obs.value_num * KM_TO_MI, 0),
      n2: nm(F.top[1].entity), v2: unitText(lang, 'km', F.top[1].obs.value_num, 0), n3: nm(F.top[2].entity), v3: unitText(lang, 'km', F.top[2].obs.value_num, 0),
      share: pctOf(lang, F.top[0].obs.value_num, F.world.value_num), worldV: unitText(lang, 'km', F.world.value_num, 0),
      none: n0(F.none), sov: n0(F.sov), shortest: nm(F.shortest.entity), shortestV: unitText(lang, 'km', F.shortest.obs.value_num, 1),
      us: nm(F.us.entity), usV: unitText(lang, 'km', F.us.obs.value_num, 0), usMi: unitText(lang, 'mi', F.us.obs.value_num * KM_TO_MI, 0), usRank: n0(F.us.rank),
      au: nm(F.au.entity), auV: unitText(lang, 'km', F.au.obs.value_num, 0), uk: nm(F.uk.entity), ukV: unitText(lang, 'km', F.uk.obs.value_num, 0),
      over10k: n0(F.over10k.length),
      jp: nm(F.jp.entity), cn: nm(F.cn.entity), frV: unitText(lang, 'km', F.fr.obs.value_num, 0), jpV: unitText(lang, 'km', F.jp.obs.value_num, 0), jpRank: n0(F.jp.rank), cnV: unitText(lang, 'km', F.cn.obs.value_num, 0), cnRank: n0(F.cn.rank), brV: unitText(lang, 'km', F.br.obs.value_num, 0), krV: unitText(lang, 'km', F.kr.obs.value_num, 0), egV: unitText(lang, 'km', F.eg.obs.value_num, 0),
    }),
    poverty: () => {
      const pv = (x) => pctText(lang, x.obs.value_num);
      return {
        n1: nm(F.top[0].entity), v1: pv(F.top[0]), y1: F.top[0].obs.period, n2: nm(F.top[1].entity), v2: pv(F.top[1]), n3: nm(F.top[2].entity), v3: pv(F.top[2]),
        count: n0(F.count), half: n0(F.half.length), halfList: names(F.half), under1: n0(F.under1.length), africa: n0(F.top20Africa),
        in: nm(F.in.entity), inV: pv(F.in), inY: F.in.obs.period, ng: nm(F.ng.entity), ngV: pv(F.ng), ngY: F.ng.obs.period,
        us: nm(F.us.entity), usV: pv(F.us), usY: F.us.obs.period, cn: nm(F.cn.entity), cnV: pv(F.cn), cnY: F.cn.obs.period,
        yMin: String(F.years[0]), yMax: String(F.years.at(-1)),
      };
    },
    dst: () => {
      const fd = (d) => fullDate(lang, d), dm = (d) => dayMonth(lang, d);
      return {
        year: String(F.year), asOf: fd(F.asOf), release: F.release ?? 'IANA tz database',
        euFwd: dm(F.eu.fwd), euBack: dm(F.eu.back), usFwd: dm(F.us.fwd), usBack: dm(F.us.back),
        auBack: dm(F.au.back), auFwd: dm(F.au.fwd), nzBack: dm(F.nz.back), nzFwd: dm(F.nz.fwd), clBack: dm(F.cl.back), clFwd: dm(F.cl.fwd),
        eg: nm(getEntity('egypt')), lb: nm(getEntity('lebanon')), egFwd: dm(F.eg.fwd), egBack: dm(F.eg.back), ilFwd: dm(F.il.fwd), lbFwd: dm(F.lb.fwd), lbBack: dm(F.lb.back),
        yesN: n0(F.yes.length), partN: n0(F.part.length), changeN: n0(F.yes.length + F.part.length), noN: n0(F.sovNo.length), sovCount: n0(F.sovCount),
        part: names(F.part, (r) => r.e), south: names(F.south, (r) => r.e), bigNone: names(F.bigNone, (r) => r.e),
        counts: list(lang, F.counts.map((c) => `${C(c.id)} ${n0(c.rows.length)}`)),
        noShare: pctText(lang, F.noShare * 100, 0), worldY: F.worldPop.period,
        oneWay: list(lang, F.oneWay.map((r) => `${nm(r.e)} (${fd(r.d.back ?? r.d.fwd)})`)),
      };
    },
  }[key]();
  return { data: d, x };
}

// Continent names come from the countries-by-continent guide's text.
export const continentName = (lang, id) => guideStrings(lang).continents.names[id] ?? id;
export { rowName };
