// Public holidays by country and year, read from the travel.public_holidays rows
// (datasets/public-holidays). Each list item reads "1 January (Friday): New Year's Day".
import { getEntities, currentValues, getSources } from './data.js';
import fs from 'node:fs';
import { getCalendar } from './calendars.js';
import path from 'node:path';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// python-holidays first; an official notice (higher priority) replaces its year.
const DIRS = ['datasets/public-holidays/observations', 'datasets/cn-state-council-holidays/observations'].map((d) => path.join(process.cwd(), d));

let cache;
// entity id -> Map(year -> { obs, rows: [{ date, day, names }] })
export function holidayYears() {
  if (cache) return cache;
  cache = new Map();
  const ids = new Set(getEntities().map((e) => e.id));
  for (const DIR of DIRS.filter((d) => fs.existsSync(d))) for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
    for (const obs of JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))) {
      if (obs.field_key !== 'travel.public_holidays' || !ids.has(obs.entity_id)) continue;
      const year = String(obs.period);
      const rows = (obs.value?.list ?? []).map((s) => {
        const m = s.match(/^(\d{1,2}) (\w+) \((\w+)\): (.+)$/);
        if (!m) return null;
        const date = `${year}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
        return { date, day: m[3], label: `${+m[1]} ${m[2]}`, names: m[4].split('; ') };
      }).filter(Boolean);
      if (!cache.has(obs.entity_id)) cache.set(obs.entity_id, new Map());
      cache.get(obs.entity_id).set(year, { obs, rows });
    }
  }
  return cache;
}

export const holidayYearList = () => [...new Set([...holidayYears().values()].flatMap((m) => [...m.keys()]))].sort();
export const holidaysFor = (id, year) => holidayYears().get(id)?.get(String(year)) ?? null;
// Observed and swapped days off are not counted as holidays of their own.
export const isExtraDayOff = (name) => /\(observed\)|\(swapped day off\)/i.test(name);
export const holidayCount = (rows) => new Set(rows.filter((r) => !r.names.every(isExtraDayOff)).map((r) => r.date)).size;
export const holidaySource = (obs) => getSources().get(obs?.source_id ?? 'public-holidays');

// Make-up working days (weekend days that are worked) in one year, from the business-day calendar.
export const makeupDays = (id, year) => (getCalendar(id)?.days ?? []).filter((d) => d.kind === 'makeup_workday' && d.date.startsWith(String(year)));
// The business-day calendar's facts for one year: working days, status and source.
export const calendarYear = (id, year) => getCalendar(id)?.years.find((y) => y.year === +year) ?? null;

// RFC 5545 calendar of one country's holidays for one year (all-day events), plus its
// make-up working days as events marked "Working day".
export function icsFor(e, year, rows, site, makeup = []) {
  const esc = (s) => s.replace(/[\;,]/g, (c) => `\\${c}`);
  const d = (iso) => iso.replace(/-/g, '');
  const next = (iso) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Diplomatica//Public holidays//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(`${e.name} public holidays ${year}`)}`];
  for (const r of rows) {
    lines.push('BEGIN:VEVENT', `UID:${r.date}-${e.id}@diplomatica.io`, `DTSTAMP:${d(r.date)}T000000Z`, `DTSTART;VALUE=DATE:${d(r.date)}`, `DTEND;VALUE=DATE:${next(r.date)}`,
      `SUMMARY:${esc(r.names.join(' / '))} (${esc(e.name)})`, `URL:${site}/holidays/${e.id}/${year}/`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  for (const m of makeup) {
    lines.push('BEGIN:VEVENT', `UID:${m.date}-${e.id}-workday@diplomatica.io`, `DTSTAMP:${d(m.date)}T000000Z`, `DTSTART;VALUE=DATE:${d(m.date)}`, `DTEND;VALUE=DATE:${next(m.date)}`,
      `SUMMARY:${esc(`Working day (make-up${m.observes ? ` for ${shortDate(m.observes)}` : ''})`)} (${esc(e.name)})`, `URL:${site}/holidays/${e.id}/${year}/`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const addDays = (iso, n) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const dow = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
export const shortDate = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;

// Breaks of three days or more made by public holidays next to the weekend, and
// one-day "bridges": a single working day between a holiday and a weekend (or
// another holiday) that, taken off, joins them into a longer break.
export function longBreaks(rows, weekendText = 'Saturday and Sunday') {
  const weekend = new Set(DAYS.map((d, i) => (weekendText.includes(d) ? i : -1)).filter((i) => i >= 0));
  const hol = new Map(rows.map((r) => [r.date, r.names]));
  const off = (iso) => hol.has(iso) || weekend.has(dow(iso));
  const year = rows[0]?.date.slice(0, 4);
  if (!year) return { breaks: [], bridges: [] };
  const runOf = (start, isOff) => { let a = start, b = start; while (isOff(addDays(a, -1))) a = addDays(a, -1); while (isOff(addDays(b, 1))) b = addDays(b, 1); return [a, b]; };
  const len = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
  const seen = new Set(), breaks = [];
  for (const r of rows) {
    const [a, b] = runOf(r.date, off);
    if (seen.has(a)) continue;
    seen.add(a);
    const n = len(a, b);
    if (n >= 3) breaks.push({ from: a, to: b, days: n, names: [...new Set(rows.filter((x) => x.date >= a && x.date <= b).flatMap((x) => x.names.map((s) => s.replace(/ \(observed\)$/, ''))))] });
  }
  const bridges = [];
  for (const r of rows) {
    for (const step of [-1, 1]) {
      const gap = addDays(r.date, step);
      if (off(gap) || !off(addDays(gap, step)) || gap.slice(0, 4) !== year) continue;
      const [a, b] = runOf(gap, (iso) => iso === gap || off(iso));
      const n = len(a, b);
      if (n >= 4 && !bridges.some((x) => x.day === gap)) bridges.push({ day: gap, weekday: DAYS[dow(gap)], from: a, to: b, days: n, holiday: r.names[0].replace(/ \(observed\)$/, '') });
    }
  }
  bridges.sort((x, y) => x.day.localeCompare(y.day));
  return { breaks, bridges };
}

// Regional holidays for one country and year, for the holiday page: holidays that only some
// states or provinces keep, national holidays some of them skip, and working days per region.
import { getSubdivisionFile, regionCalendars } from './calendars.js';
import { placeCode } from './subdivisions.js';
const REGION_WORD = {
  'united-states': ['state', 'states and territories'], australia: ['state or territory', 'states and territories'], canada: ['province or territory', 'provinces and territories'],
  germany: ['state', 'states and areas'], austria: ['state', 'states'], india: ['state or union territory', 'states and union territories'], brazil: ['state', 'states'],
  malaysia: ['state', 'states'], micronesia: ['state', 'states'], switzerland: ['canton', 'cantons'], spain: ['autonomous community', 'autonomous communities'],
  argentina: ['province', 'provinces'], italy: ['province', 'provinces'], 'united-kingdom': ['nation', 'nations'], 'new-zealand': ['region', 'regions'],
  'bosnia-and-herzegovina': ['entity', 'entities'], 'el-salvador': ['department', 'departments'], nicaragua: ['department', 'departments'], bolivia: ['department', 'departments'],
  'solomon-islands': ['province', 'provinces'], 'cabo-verde': ['municipality', 'municipalities'], andorra: ['parish', 'parishes'], portugal: ['district', 'districts'],
  poland: ['voivodeship', 'voivodeships'], slovakia: ['region', 'regions'], finland: ['region', 'regions'], norway: ['county', 'counties'],
};
export const regionWord = (id) => REGION_WORD[id] ?? ['region', 'regions'];

export function regionalHolidays(id, year) {
  const file = getSubdivisionFile(id);
  if (!file) return null;
  const y = String(year);
  const name = (r) => r.name;
  const only = new Map(), skipped = new Map();
  for (const r of file.subdivisions) {
    const addDates = new Set(r.add.filter((d) => d.date.startsWith(y)).map((d) => d.date));
    // A national holiday kept under a local name (Presidents' Day for Washington's Birthday) is
    // a rename, not an extra day: it shows in neither list.
    const renamed = new Set(r.remove.filter((d) => d.date.startsWith(y) && d.kind === 'holiday').map((d) => d.date));
    for (const d of r.add) {
      if (!d.date.startsWith(y) || d.kind !== 'holiday' || renamed.has(d.date)) continue;
      const k = `${d.date}|${d.name}`;
      if (!only.has(k)) only.set(k, { date: d.date, name: d.name, local_name: d.local_name, regions: [] });
      only.get(k).regions.push(r);
    }
    for (const d of r.remove) {
      if (!d.date.startsWith(y) || d.kind !== 'holiday' || addDates.has(d.date)) continue;
      const k = `${d.date}|${d.name}`;
      if (!skipped.has(k)) skipped.set(k, { date: d.date, name: d.name, regions: [] });
      skipped.get(k).regions.push(r);
    }
  }
  const sort = (m) => [...m.values()].map((x) => ({ ...x, regions: x.regions.map(name).sort((a, b) => a.localeCompare(b)) })).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const working = regionCalendars(id).map(({ region, place, calendar }) => ({ code: region.code, place, name: region.name, weekend: region.weekend ? calendar.weekend_names : null, working_days: calendar.years.find((x) => x.year === +year)?.working_days })).sort((a, b) => a.name.localeCompare(b.name));
  const confirmed = file.subdivisions.filter((r) => r.confirmed_years?.[y]).map(name).sort((a, b) => a.localeCompare(b));
  return { confirmed, count: file.subdivisions.length, iso2: file.iso2, word: regionWord(id), only: sort(only), skipped: sort(skipped), working, api: `/v1/calendars/${id}/subdivisions.json`, example: placeCode(file.iso2, file.subdivisions[0]) };
}
