// Public holidays by country and year, read from the travel.public_holidays rows
// (datasets/public-holidays). Each list item reads "1 January (Friday): New Year's Day".
import { getEntities, currentValues, getSources } from './data.js';
import fs from 'node:fs';
import path from 'node:path';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DIR = path.join(process.cwd(), 'datasets/public-holidays/observations');

let cache;
// entity id -> Map(year -> { obs, rows: [{ date, day, names }] })
export function holidayYears() {
  if (cache) return cache;
  cache = new Map();
  const ids = new Set(getEntities().map((e) => e.id));
  if (!fs.existsSync(DIR)) return cache;
  for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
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
export const holidayCount = (rows) => new Set(rows.filter((r) => !r.names.every((n) => /observed/i.test(n))).map((r) => r.date)).size;
export const holidaySource = () => getSources().get('public-holidays');

// RFC 5545 calendar of one country's holidays for one year (all-day events).
export function icsFor(e, year, rows, site) {
  const esc = (s) => s.replace(/[\;,]/g, (c) => `\\${c}`);
  const d = (iso) => iso.replace(/-/g, '');
  const next = (iso) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Diplomatica//Public holidays//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(`${e.name} public holidays ${year}`)}`];
  for (const r of rows) {
    lines.push('BEGIN:VEVENT', `UID:${r.date}-${e.id}@diplomatica.io`, `DTSTAMP:${d(r.date)}T000000Z`, `DTSTART;VALUE=DATE:${d(r.date)}`, `DTEND;VALUE=DATE:${next(r.date)}`,
      `SUMMARY:${esc(r.names.join(' / '))} (${esc(e.name)})`, `URL:${site}/holidays/${e.id}/${year}/`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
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
