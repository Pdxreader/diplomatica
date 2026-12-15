#!/usr/bin/env node
// Official holiday notices -> calendar days and observation rows.
//
// datasets/cn-state-council-holidays/notices.json holds each year's State Council notice,
// entered by hand from the published text: for every holiday period the days off, the
// statutory holiday dates and the make-up working days (调休). This script expands each
// notice into calendar rows (datasets/cn-state-council-holidays/calendar/china.json) and
// observation rows (travel.public_holidays, travel.public_holiday_count,
// travel.working_days_count, travel.makeup_workdays, travel.calendar_status).
// src/lib/calendars.js lets these rows replace the python-holidays prediction for that year.
//
//   npm run build:notices          (tests/calendars.test.mjs checks the files are in sync)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDays, isoWeekday, workingDaysOf } from '../src/lib/workdays.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const longDate = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const dayLabel = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} (${DAYS[isoWeekday(iso)]})`;

// One notice -> calendar day rows. Inside each period, weekdays that are not statutory
// holidays are first "observed" days (making up for statutory days that fell on the
// weekend), then "bridge" days, each paired in date order with a make-up working day.
export function expandNotice(n) {
  const wk = new Set(n.weekend);
  const days = [];
  for (const p of n.periods) {
    const stat = new Set(p.statutory);
    let owed = p.statutory.filter((d) => wk.has(isoWeekday(d))).length;
    const bridges = [];
    for (let d = p.off[0]; d <= p.off[1]; d = addDays(d, 1)) {
      if (stat.has(d)) days.push({ date: d, kind: 'holiday', name: p.name, local_name: p.local_name, holiday_id: p.id });
      else if (wk.has(isoWeekday(d))) continue;
      else if (owed > 0) { owed--; days.push({ date: d, kind: 'observed', name: `${p.name} (observed)`, local_name: `${p.local_name}（补假）`, holiday_id: p.id }); }
      else bridges.push(d);
    }
    const makeup = [...p.makeup].sort();
    if (bridges.length !== makeup.length) throw new Error(`${n.year} ${p.name}: ${bridges.length} swapped days off but ${makeup.length} make-up working days`);
    if (owed > 0) throw new Error(`${n.year} ${p.name}: ${owed} statutory weekend days have no weekday off in the period`);
    bridges.forEach((d, i) => {
      days.push({ date: d, kind: 'bridge', name: `${p.name} (swapped day off)`, local_name: `${p.local_name}（调休）`, holiday_id: p.id, observes: makeup[i] });
      days.push({ date: makeup[i], kind: 'makeup_workday', name: `Make-up working day for ${p.name}`, local_name: '调休上班', holiday_id: p.id, observes: d });
    });
    for (const d of makeup) if (!wk.has(isoWeekday(d))) throw new Error(`${n.year} ${p.name}: make-up day ${d} is not a weekend day`);
  }
  for (const d of days) if (!d.date.startsWith(String(n.year))) throw new Error(`${n.year}: ${d.date} is outside the year`);
  return days.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}

export function buildNotices(notices, retrieved) {
  const calendars = new Map(), observations = new Map();
  for (const n of notices) {
    const days = expandNotice(n).map((d) => ({ ...d, status: n.status }));
    const ref = n.number ? `${n.title} (${n.number})` : n.title;
    const base = { entity_id: n.entity_id, period: String(n.year), as_of: n.published, source_id: 'cn-state-council-holidays', license_id: 'public-domain-prc-official',
      method: 'reported', retrieved_at: retrieved, release: `${ref}, published ${longDate(n.published)}`, url: n.url };
    const offDays = days.filter((d) => d.kind !== 'makeup_workday');
    const statutory = new Set(days.filter((d) => d.kind === 'holiday').map((d) => d.date));
    const makeup = days.filter((d) => d.kind === 'makeup_workday').map((d) => d.date);
    const wd = workingDaysOf(n.year, n.weekend, days);
    const rows = [
      { ...base, field_key: 'travel.public_holidays', value: { list: offDays.map((d) => `${dayLabel(d.date)}: ${d.name}`), ordered: true }, value_num: null, unit: null,
        note: `Days off set by the State Council notice. "Observed" days replace statutory holidays that fall on a weekend; "swapped" days off are paid back by working on make-up days (调休). Weekend days inside a holiday break are not listed.` },
      { ...base, field_key: 'travel.public_holiday_count', value: statutory.size, value_num: statutory.size, unit: 'days',
        note: 'Statutory public holiday dates in the year (法定节假日). Observed and swapped days off are not counted.' },
      { ...base, field_key: 'travel.working_days_count', value: wd, value_num: wd, unit: 'days',
        note: 'Weekdays outside the Saturday and Sunday weekend, minus public holidays, observed and swapped days off, plus make-up working days, as set by the State Council notice.' },
      { ...base, field_key: 'travel.makeup_workdays', value: { list: makeup.map(dayLabel), ordered: true }, value_num: makeup.length, unit: 'days',
        note: 'Weekend days that are official working days (调休上班), set by the State Council notice.' },
      { ...base, field_key: 'travel.calendar_status', value: { text: `Confirmed by State Council notice${n.number ? ` ${n.number}` : ''}, published ${longDate(n.published)}` }, value_num: null, unit: null, note: null },
    ];
    if (!observations.has(n.entity_id)) observations.set(n.entity_id, []);
    observations.get(n.entity_id).push(...rows);
    if (!calendars.has(n.entity_id)) calendars.set(n.entity_id, { entity_id: n.entity_id, weekend: n.weekend, source_id: 'cn-state-council-holidays', license_id: 'public-domain-prc-official', notices: [], days: [] });
    const cal = calendars.get(n.entity_id);
    cal.notices.push({ year: n.year, status: n.status, title: n.title, title_en: n.title_en, number: n.number, published: n.published, url: n.url, working_days: wd });
    cal.days.push(...days);
  }
  for (const cal of calendars.values()) { cal.notices.sort((a, b) => a.year - b.year); cal.days.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind)); }
  for (const rows of observations.values()) rows.sort((a, b) => a.field_key.localeCompare(b.field_key) || b.period.localeCompare(a.period));
  return { calendars, observations };
}

export const calendarJson = (cal) => {
  const { days, ...head } = cal;
  return `${JSON.stringify(head, null, 1).replace(/\n}$/, ',\n "days": [\n')}${days.map((d) => `  ${JSON.stringify(d)}`).join(',\n')}\n ]\n}\n`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.join(ROOT, 'datasets/cn-state-council-holidays');
  const notices = JSON.parse(fs.readFileSync(path.join(dir, 'notices.json'), 'utf8'));
  const retrieved = JSON.parse(fs.readFileSync(path.join(dir, 'source.json'), 'utf8')).last_checked;
  const { calendars, observations } = buildNotices(notices, retrieved);
  for (const sub of ['calendar', 'observations']) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  for (const [id, cal] of calendars) fs.writeFileSync(path.join(dir, 'calendar', `${id}.json`), calendarJson(cal));
  for (const [id, rows] of observations) fs.writeFileSync(path.join(dir, 'observations', `${id}.json`), JSON.stringify(rows, null, 1) + '\n');
  for (const c of calendars.values()) for (const n of c.notices) console.log(`${c.entity_id} ${n.year}: ${n.working_days} working days (${n.status})`);
}
