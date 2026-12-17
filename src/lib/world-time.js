// World clock section (/time/): time zones, daylight saving, weekends and public holidays
// for every country and territory, and for the city pages in src/lib/time-paths.js.
//
// Cited facts come from the IANA tz rows (datasets/iana-tz: travel.time_zones,
// travel.capital_time_zone, travel.daylight_saving) and the holiday rows
// (datasets/public-holidays: travel.public_holidays, travel.weekend_days). The live clocks
// and the meeting planner run in the visitor's browser with its own copy of the tz rules
// (Intl), so they agree with the cited offsets except in the rare weeks after a country
// changes its rules and before a browser update.
import { getEntities, getEntity, currentValue, getSources, getLicenses, SITE, nameIn } from './data.js';
import { holidayYears, isExtraDayOff } from './holidays.js';
import { dstOf, fmtOffset } from './list-guides.js';
import { TIME_CITIES, timePath, timeTranslated, alsoCity } from './time-paths.js';
import fs from 'node:fs';
import path from 'node:path';

export { dstOf, fmtOffset };
const DAY = 86400000;
const iso = (d) => d.toISOString().slice(0, 10);

// ---- Zones ------------------------------------------------------------------------
// "America/New York (Eastern (most areas)): UTC−05:00, UTC−04:00 in summer"
const offMins = (s) => { const m = s.match(/UTC([+\-−])(\d\d):(\d\d)/); return m ? (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3])) : null; };
export function parseZone(s) {
  const i = s.lastIndexOf(': UTC');
  if (i < 0) return null;
  const left = s.slice(0, i), right = s.slice(i + 2);
  const zone = left.replace(/ \(.*$/, '').replace(/ /g, '_');
  const comment = left.includes(' (') ? left.slice(left.indexOf(' (') + 2, -1) : null;
  const [std, summer] = right.split(', ').map(offMins);
  return { zone, comment, std, summer: summer ?? null };
}

// Offset of a zone at an instant, in minutes, from the runtime's tz rules.
const offFmt = new Map();
export function offsetAt(zone, date) {
  if (zone === 'UTC') return 0;
  if (!offFmt.has(zone)) offFmt.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }));
  const t = offFmt.get(zone).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const m = t.match(/GMT([+-])(\d\d):(\d\d)/);
  return m ? (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}
// Clock changes in the 400 days from `from`: [{ date (local, YYYY-MM-DD), from, to }].
const transCache = new Map();
export function transitions(zone, from = new Date()) {
  const key = `${zone}|${iso(from)}`;
  if (transCache.has(key)) return transCache.get(key);
  const out = [];
  let prev = offsetAt(zone, from);
  for (let t = from.getTime() + DAY; t < from.getTime() + 400 * DAY; t += DAY) {
    const o = offsetAt(zone, new Date(t));
    if (o !== prev) {
      // Narrow to the hour, then give the local date of the change.
      let lo = t - DAY, hi = t;
      while (hi - lo > 3600000) { const mid = Math.floor((lo + hi) / 2); if (offsetAt(zone, new Date(mid)) === prev) lo = mid; else hi = mid; }
      out.push({ date: iso(new Date(hi + o * 60000)), from: prev, to: o });
      prev = o;
    }
  }
  transCache.set(key, out);
  return out;
}

// Generic zone name in a language from Unicode CLDR ("Japan Time", "日本時間", "Hora del Pacífico").
export function zoneName(zone, lang, intl) {
  if (zone === 'UTC') return lang === 'en' ? 'Coordinated Universal Time' : new Intl.DateTimeFormat(intl, { timeZone: 'UTC', timeZoneName: 'long' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value;
  try {
    const n = new Intl.DateTimeFormat(intl, { timeZone: zone, timeZoneName: 'longGeneric' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value;
    // CLDR falls back to "GMT+05:00" or a bare city where it has no name; keep those out.
    return n && !/^(GMT|UTC)/.test(n) ? n : null;
  } catch { return null; }
}
// "New York" from "America/New_York".
export const zoneCity = (zone) => zone.split('/').pop().replace(/_/g, ' ');

// ---- Places -----------------------------------------------------------------------
const tzSource = () => getSources().get('iana-tz');
const holSource = () => getSources().get('public-holidays');
export const timeSources = () => ({ tz: tzSource(), holidays: holSource(), tzLicense: getLicenses().get(tzSource()?.license_id), holLicense: getLicenses().get(holSource()?.license_id) });

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Weekend days as weekday numbers (0 = Sunday), from travel.weekend_days.
export function weekendOf(id) {
  const obs = currentValue(id, 'travel.weekend_days');
  const t = obs?.value?.text ?? 'Saturday and Sunday';
  const days = WEEKDAYS.map((d, i) => (t.includes(d) ? i : -1)).filter((i) => i >= 0);
  return { days: days.length ? days : [0, 6], obs };
}

// Public holidays from a date on, with the day's names (observed and swapped days off are
// kept, since offices close on them).
export function holidaysFrom(id, fromIso, max = 100) {
  const years = holidayYears().get(id);
  if (!years) return [];
  return [...years.keys()].sort().flatMap((y) => years.get(y).rows).filter((r) => r.date >= fromIso).slice(0, max)
    .map((r) => ({ date: r.date, names: r.names, extra: r.names.every(isExtraDayOff) }));
}
export const holidayObs = (id) => { const y = holidayYears().get(id); return y ? [...y.values()].at(-1).obs : null; };

const placeCache = new Map();
// Everything the time pages need about one country or territory.
export function placeTime(id) {
  if (placeCache.has(id)) return placeCache.get(id);
  const e = getEntity(id);
  const capObs = currentValue(id, 'travel.capital_time_zone');
  const zonesObs = currentValue(id, 'travel.time_zones');
  if (!e || !capObs) return null;
  const zones = (zonesObs?.value?.list ?? []).map(parseZone).filter(Boolean);
  const capZone = capObs.value.text;
  const cap = zones.find((z) => z.zone === capZone) ?? { zone: capZone, comment: null, std: offsetAt(capZone, new Date(Date.UTC(new Date().getUTCFullYear(), 0, 15))), summer: null };
  const stds = [...new Set(zones.map((z) => z.std))].sort((a, b) => a - b);
  const p = { e, id, capZone, cap, zones: zones.length ? zones : [cap], stds: stds.length ? stds : [cap.std], capObs, zonesObs, dst: dstOf(e), weekend: weekendOf(id) };
  placeCache.set(id, p);
  return p;
}
export const timePlaces = () => getEntities().filter((e) => !['world', 'ocean'].includes(e.kind)).map((e) => placeTime(e.id)).filter(Boolean);

// A city page: the city's own zone, inside its country.
export function cityTime(slug) {
  const c = TIME_CITIES.find((x) => x.slug === slug);
  if (!c) return null;
  const p = placeTime(c.country);
  const z = p.zones.find((x) => x.zone === c.zone);
  if (!z) throw new Error(`time-paths: ${c.zone} is not listed for ${c.country}`);
  return { ...c, place: p, z };
}

// ---- Names and links ---------------------------------------------------------------
// The time page for a place in a language: translated where there is one, else English.
export const timeHref = (lang, slug) => (lang === 'en' || !timeTranslated(slug) ? timePath(slug) : `/${lang}${timePath(slug)}`);

// Cities for the world clock grid and the "time difference" tables: [key, zone, entity id or null, city slug or null].
export const MAJOR_CLOCKS = [
  ['utc', 'UTC', null, null],
  ['los-angeles', 'America/Los_Angeles', 'united-states', 'los-angeles'],
  ['new-york', 'America/New_York', 'united-states', 'new-york'],
  ['brazil', 'America/Sao_Paulo', 'brazil', null],
  ['united-kingdom', 'Europe/London', 'united-kingdom', null],
  ['france', 'Europe/Paris', 'france', null],
  ['nigeria', 'Africa/Lagos', 'nigeria', null],
  ['egypt', 'Africa/Cairo', 'egypt', null],
  ['russia', 'Europe/Moscow', 'russia', null],
  ['united-arab-emirates', 'Asia/Dubai', 'united-arab-emirates', null],
  ['india', 'Asia/Kolkata', 'india', null],
  ['china', 'Asia/Shanghai', 'china', null],
  ['singapore', 'Asia/Singapore', 'singapore', null],
  ['japan', 'Asia/Tokyo', 'japan', null],
  ['sydney', 'Australia/Sydney', 'australia', 'sydney'],
  ['new-zealand', 'Pacific/Auckland', 'new-zealand', null],
];
export const DIFF_CLOCKS = ['utc', 'los-angeles', 'new-york', 'united-kingdom', 'france', 'united-arab-emirates', 'india', 'china', 'japan', 'sydney'];

// ---- Planner and API data ------------------------------------------------------------
// One entry per choosable place: every country and territory (at its capital's zone) and
// every city page. Keys are the time page slugs; "utc" is UTC itself.
export function plannerPlaces() {
  const out = [{ key: 'utc', zone: 'UTC', country: null }];
  for (const p of timePlaces()) out.push({ key: p.id, zone: p.capZone, country: p.id });
  for (const c of TIME_CITIES) out.push({ key: c.slug, zone: c.zone, country: c.country, city: true });
  return out;
}

// /v1/time.json: zones, offsets, daylight saving, weekends and two years of holidays.
export function timeApi(fromIso = iso(new Date())) {
  const { tz, holidays, tzLicense, holLicense } = timeSources();
  const years = [...new Set([...holidayYears().values()].flatMap((m) => [...m.keys()]))].sort();
  const place = (p) => ({
    id: p.id, name: p.e.name, kind: p.e.kind, iso2: p.e.iso2 ?? null, capital: p.e.capital ?? null,
    capital_time_zone: p.capZone,
    time_zones: p.zones.map((z) => ({ zone: z.zone, ...(z.comment ? { area: z.comment } : {}), utc_offset: fmtOffset(z.std), utc_offset_minutes: z.std, summer_offset_minutes: z.summer })),
    daylight_saving: p.dst ? { status: p.dst.status, ...(p.dst.fwd ? { next_forward: p.dst.fwd } : {}), ...(p.dst.back ? { next_back: p.dst.back } : {}) } : null,
    weekend: p.weekend.days.map((d) => WEEKDAYS[d]),
    holidays: holidaysFrom(p.id, `${years[0]}-01-01`, 400).map((h) => ({ date: h.date, name: h.names.join('; ') })),
    page: `${SITE}${timePath(p.id)}`,
  });
  return {
    title: 'World clock: time zones, daylight saving, weekends and public holidays',
    description: 'Every country and territory with its IANA time zones and UTC offsets (standard and summer), its next daylight saving changes, its weekend days and its public holidays, plus the city pages of the Diplomatica world clock.',
    retrieved_at: tz?.last_checked,
    sources: [
      { id: tz?.id, name: tz?.short_name ?? tz?.publisher, release: currentValue('japan', 'travel.time_zones')?.release, url: tz?.url, license: tzLicense?.name ?? tz?.license_id, fields: ['time_zones', 'capital_time_zone', 'daylight_saving'] },
      { id: holidays?.id, name: holidays?.short_name ?? holidays?.publisher, url: holidays?.url, license: holLicense?.name ?? holidays?.license_id, fields: ['holidays', 'weekend'] },
    ],
    holiday_years: years,
    cite: `Diplomatica, "World clock and time zones" (IANA tz database; python-holidays), ${SITE}/time/, retrieved ${fromIso}.`,
    pages: { world_clock: `${SITE}/time/`, utc: `${SITE}/time/utc/`, meeting_planner: `${SITE}/time/meeting-planner/` },
    places: timePlaces().map(place),
    cities: TIME_CITIES.map((c) => ({ slug: c.slug, name: c.names.en, zone: c.zone, country: c.country, page: `${SITE}${timePath(c.slug)}` })),
  };
}

// ---- Facts for the hub's answers ------------------------------------------------------
export function worldFacts() {
  const places = timePlaces();
  const zones = new Set(places.flatMap((p) => p.zones.map((z) => z.zone)));
  const stds = [...new Set(places.flatMap((p) => p.zones.map((z) => z.std)))].sort((a, b) => a - b);
  const most = [...places].sort((a, b) => b.stds.length - a.stds.length || a.e.name.localeCompare(b.e.name));
  const odd = places.filter((p) => p.e.kind === 'sovereign' && p.zones.some((z) => z.std % 60 !== 0)).sort((a, b) => a.e.name.localeCompare(b.e.name));
  const utc0 = places.filter((p) => p.cap.std === 0).sort((a, b) => a.e.name.localeCompare(b.e.name));
  return { places, zones: zones.size, stds, most, odd, utc0 };
}

// ---- World time zone map ----------------------------------------------------------------
// Countries shaded by the standard UTC offset of the capital, in seven bands from west to
// east with UTC±0 in neutral grey (a diverging scale: teal west of Greenwich, gold east).
export const TIME_MAP_PATH = '/media/maps/world-time-zones-map.svg';
export const TIME_BANDS = [
  { id: 'w3', lo: -720, hi: -481, label: 'UTC−12 to −8' },
  { id: 'w2', lo: -480, hi: -241, label: 'UTC−7:59 to −4' },
  { id: 'w1', lo: -240, hi: -1, label: 'UTC−3:59 to −0:01' },
  { id: 'z', lo: 0, hi: 0, label: 'UTC±0' },
  { id: 'e1', lo: 1, hi: 239, label: 'UTC+0:01 to +3:59' },
  { id: 'e2', lo: 240, hi: 479, label: 'UTC+4 to +7:59' },
  { id: 'e3', lo: 480, hi: 900, label: 'UTC+8 to +14' },
];
export const bandOf = (mins) => TIME_BANDS.find((b) => mins >= b.lo && mins <= b.hi)?.id ?? null;
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(process.cwd(), p), 'utf8'));
let worldMapCache;
export function timeMapImage() {
  const m = (worldMapCache ??= readJson('data/world-map.json'));
  return {
    path: TIME_MAP_PATH, width: m.width, height: m.height + 24 + 34,
    name: 'World time zone map: countries by UTC offset',
    alt: 'World map of time zones: each country is shaded by the standard UTC offset of its capital, teal west of Greenwich, grey at UTC±0 and gold to the east.',
    basedOn: ['https://www.iana.org/time-zones', 'https://www.naturalearthdata.com/'],
  };
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function timeMapSvg() {
  const m = (worldMapCache ??= readJson('data/world-map.json'));
  const img = timeMapImage();
  const H = img.height;
  const byId = new Map(timePlaces().map((p) => [p.id, p]));
  const groups = new Map();
  for (const [id, d] of Object.entries(m.paths)) {
    const p = byId.get(id);
    const c = p ? bandOf(p.cap.std) ?? 'none' : 'none';
    groups.set(c, (groups.get(c) ?? '') + d);
  }
  const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
  const legend = TIME_BANDS.map((b, i) => { const x = 12 + i * 140; return `<rect class="${b.id}" x="${x}" y="${m.height + 6}" width="14" height="14" rx="3"/><text class="lg" x="${x + 20}" y="${m.height + 18}">${esc(b.label)}</text>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.width} ${H}" width="${m.width}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(img.name)}</title>
<desc id="d">${esc(img.alt)}</desc>
<style>.bg{fill:#f8f6f1}.c path{stroke:#f8f6f1;stroke-width:.5}.lg{font:400 12px ${FONT};fill:#33373d}.cr{font:400 11px ${FONT};fill:#6f747c}
.w3{fill:#0b4a52}.w2{fill:#2f8189}.w1{fill:#8cc4c7}.z{fill:#cfcbc2}.e1{fill:#e8cf8a}.e2{fill:#c9962e}.e3{fill:#7d5410}.none{fill:#ebe8e0}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.c path{stroke:#121417}.lg{fill:#ecebe6}.cr{fill:#8e9399}.w3{fill:#7fd0d6}.w2{fill:#3f9aa2}.w1{fill:#245f65}.z{fill:#55585d}.e1{fill:#6b5620}.e2{fill:#b5862a}.e3{fill:#f0c96a}.none{fill:#24282c}}</style>
<rect class="bg" width="${m.width}" height="${H}"/>
<g class="c">${[...groups].map(([c, d]) => `<path class="${c}" d="${d}"/>`).join('')}</g>
${legend}
<text class="cr" x="${m.width - 8}" y="${H - 8}" text-anchor="end">Standard time of each capital. Time zones: IANA tz database (public domain). Map: Diplomatica, Natural Earth. CC BY 4.0</text>
</svg>
`;
}

// ---- Example planner grid (image for the meeting planner page) ---------------------------
export const PLANNER_IMAGE_PATH = '/media/maps/meeting-planner-new-york-london-tokyo.svg';
export const PLANNER_EXAMPLE = { date: '2027-01-20', zones: [['New York', 'America/New_York'], ['London', 'Europe/London'], ['Tokyo', 'Asia/Tokyo']] };
export const plannerImage = () => ({
  path: PLANNER_IMAGE_PATH, width: 1000, height: 420,
  name: 'Meeting planner example: New York, London and Tokyo on 20 January 2027',
  alt: 'Meeting planner grid for New York, London and Tokyo on 20 January 2027: 24 columns of hours, working hours shaded, with the hours that fall inside the working day in two of the three cities marked.',
  basedOn: ['https://www.iana.org/time-zones'],
});
const localHour = (zone, t) => Math.floor((((t.getUTCHours() * 60 + t.getUTCMinutes() + offsetAt(zone, t)) % 1440) + 1440) % 1440 / 60);
export function plannerSvg() {
  const { date, zones } = PLANNER_EXAMPLE;
  const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
  const start = new Date(`${date}T00:00:00Z`).getTime() - offsetAt(zones[0][1], new Date(`${date}T12:00:00Z`)) * 60000;
  const x0 = 130, cw = 36, rh = 64, y0 = 70;
  const rows = zones.map(([name, zone], r) => {
    const cells = Array.from({ length: 24 }, (_, h) => {
      const t = new Date(start + h * 3600000);
      const lh = localHour(zone, t);
      const cls = lh >= 9 && lh < 17 ? 'wk' : lh >= 7 && lh < 21 ? 'ed' : 'nt';
      return `<rect class="${cls}" x="${x0 + h * cw}" y="${y0 + r * rh}" width="${cw - 2}" height="${rh - 6}" rx="4"/><text class="hr" x="${x0 + h * cw + (cw - 2) / 2}" y="${y0 + r * rh + rh / 2}">${String(lh).padStart(2, '0')}</text>`;
    }).join('');
    return `<text class="nm" x="12" y="${y0 + r * rh + rh / 2}">${esc(name)}</text>${cells}`;
  }).join('');
  const overlap = Array.from({ length: 24 }, (_, h) => {
    const t = new Date(start + h * 3600000);
    const n = zones.filter(([, z]) => { const lh = localHour(z, t); return lh >= 9 && lh < 17; }).length;
    return n >= 2 ? `<rect class="ov" x="${x0 + h * cw - 1}" y="${y0 - 8}" width="${cw}" height="${zones.length * rh + 4}" rx="6"/>` : '';
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 420" width="1000" height="420" role="img" aria-labelledby="t d">
<title id="t">${esc(plannerImage().name)}</title>
<desc id="d">${esc(plannerImage().alt)}</desc>
<style>.bg{fill:#f8f6f1}.nm{font:600 15px ${FONT};fill:#1d2125;dominant-baseline:middle}.hr{font:500 12px ${FONT};fill:#1d2125;text-anchor:middle;dominant-baseline:middle}
.wk{fill:#8cc4c7}.ed{fill:#dcebeb}.nt{fill:#e3ded1}.ov{fill:none;stroke:#c9962e;stroke-width:2.5}.tt{font:700 18px ${FONT};fill:#0b4a52}.lg{font:400 12px ${FONT};fill:#33373d}.cr{font:400 11px ${FONT};fill:#6f747c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.nm,.hr{fill:#ecebe6}.wk{fill:#2f8189}.ed{fill:#1f3a3d}.nt{fill:#2b3035}.tt{fill:#7fd0d6}.lg{fill:#ecebe6}.cr{fill:#8e9399}.ov{stroke:#f0c96a}}</style>
<rect class="bg" width="1000" height="420"/>
<text class="tt" x="12" y="34">Meeting planner: New York, London and Tokyo, 20 January 2027</text>
${overlap}${rows}
<rect class="wk" x="12" y="${y0 + zones.length * rh + 16}" width="14" height="14" rx="3"/><text class="lg" x="32" y="${y0 + zones.length * rh + 28}">Working hours (9:00 to 17:00)</text>
<rect class="ed" x="240" y="${y0 + zones.length * rh + 16}" width="14" height="14" rx="3"/><text class="lg" x="260" y="${y0 + zones.length * rh + 28}">Early or late (7:00 to 21:00)</text>
<rect class="nt" x="470" y="${y0 + zones.length * rh + 16}" width="14" height="14" rx="3"/><text class="lg" x="490" y="${y0 + zones.length * rh + 28}">Night</text>
<rect class="ov" x="580" y="${y0 + zones.length * rh + 15}" width="16" height="16" rx="4"/><text class="lg" x="602" y="${y0 + zones.length * rh + 28}">Working hours in at least two cities</text>
<text class="cr" x="992" y="410" text-anchor="end">Time zones: IANA tz database (public domain). Image: Diplomatica, CC BY 4.0. diplomatica.io/time/meeting-planner/</text>
</svg>
`;
}

export { nameIn, alsoCity };
