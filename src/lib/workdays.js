// Business-day math over one country's calendar (the /v1/calendars/{id}.json shape).
// Pure functions with no Node or Astro imports, so the same code runs at build time,
// in tests, and in the Cloudflare Pages Function behind /v1/workdays/ (functions/v1/workdays/).
//
// A calendar stores only days that differ from the normal week:
//   holiday         a public holiday
//   observed        a weekday off in place of a holiday that fell on a weekend
//   bridge          a weekday off made by a weekend swap (China's 调休 rest days)
//   makeup_workday  a weekend day that is a working day (the other half of the swap)
// Every other day is a working day unless its weekday is in `weekend` (ISO 1=Monday … 7=Sunday).

export const DAY_OFF_KINDS = new Set(['holiday', 'observed', 'bridge']);
export const STATUS_RANK = { predicted: 0, announced: 1, gazetted: 2 };
const ISO_DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MAX_SPAN_DAYS = 3660;

export class CalendarError extends Error {
  constructor(code, message, status = 422) { super(message); this.code = code; this.status = status; }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function parseDate(s, name = 'date') {
  if (typeof s !== 'string' || !DATE_RE.test(s)) throw new CalendarError('bad_date', `${name} must be a date in YYYY-MM-DD form`, 400);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new CalendarError('bad_date', `${name} is not a real date: ${s}`, 400);
  return s;
}
export const addDays = (iso, n) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const isoWeekday = (iso) => { const d = new Date(`${iso}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };

// Wraps the JSON once: date index, weekend set, year status.
export function makeCalendar(json, { weekend } = {}) {
  const byDate = new Map();
  for (const d of json.days ?? []) {
    if (!byDate.has(d.date)) byDate.set(d.date, []);
    byDate.get(d.date).push(d);
  }
  const years = new Map((json.years ?? []).map((y) => [Number(y.year), y]));
  const yearNums = [...years.keys()].sort((a, b) => a - b);
  const wk = weekend ?? json.weekend ?? [6, 7];
  return {
    id: json.entity?.id ?? json.entity_id, json, byDate, years,
    weekend: new Set(wk.map(Number)),
    from: `${yearNums[0]}-01-01`, to: `${yearNums.at(-1)}-12-31`,
  };
}

// Weekend override from a query string: "sat,sun", "fri,sat", "6,7" or "none".
export function parseWeekend(s) {
  if (s == null || s === '') return undefined;
  if (s === 'none') return [];
  const names = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 };
  const out = String(s).toLowerCase().split(',').map((x) => names[x.trim().slice(0, 3)] ?? Number(x));
  if (out.some((n) => !(n >= 1 && n <= 7))) throw new CalendarError('bad_weekend', 'weekend must be day names like "sat,sun" or ISO numbers 1-7', 400);
  return [...new Set(out)].sort();
}

function inRange(cal, iso) {
  if (iso < cal.from || iso > cal.to) throw new CalendarError('out_of_range', `${iso} is outside this calendar (${cal.from} to ${cal.to})`);
}
export const yearStatus = (cal, iso) => cal.years.get(Number(iso.slice(0, 4)))?.status ?? 'predicted';

// Everything known about one date.
export function dayInfo(cal, iso) {
  parseDate(iso);
  inRange(cal, iso);
  const rows = cal.byDate.get(iso) ?? [];
  const wd = isoWeekday(iso);
  const makeup = rows.find((r) => r.kind === 'makeup_workday');
  const off = rows.filter((r) => DAY_OFF_KINDS.has(r.kind));
  let working, reason;
  if (makeup) { working = true; reason = 'makeup_workday'; }
  else if (off.length) { working = false; reason = off.some((r) => r.kind === 'holiday') ? 'holiday' : off[0].kind; }
  else if (cal.weekend.has(wd)) { working = false; reason = 'weekend'; }
  else { working = true; reason = 'working_day'; }
  const out = { date: iso, weekday: ISO_DAYS[wd], working, reason, status: rows[0]?.status ?? yearStatus(cal, iso) };
  const named = rows.filter((r) => r.name && r.kind !== 'makeup_workday');
  if (named.length) out.holidays = named.map((r) => ({ name: r.name, ...(r.local_name ? { local_name: r.local_name } : {}), kind: r.kind, ...(r.observes ? { observes: r.observes } : {}) }));
  if (makeup?.observes) out.makeup_for = makeup.observes;
  if (makeup?.name && makeup.name !== 'Make-up working day') out.makeup_name = makeup.name;
  return out;
}
export const isWorkingDay = (cal, iso) => dayInfo(cal, iso).working;

// Fails with calendar_not_confirmed when a date in [a, b] rests on a weaker status than `require`.
export function checkRequire(cal, a, b, require) {
  if (!require) return;
  const want = require === 'confirmed' ? 1 : STATUS_RANK[require];
  if (want == null) throw new CalendarError('bad_require', 'require must be "confirmed" (announced or gazetted) or "gazetted"', 400);
  for (let y = Number(a.slice(0, 4)); y <= Number(b.slice(0, 4)); y++) {
    const s = cal.years.get(y)?.status ?? 'predicted';
    if (STATUS_RANK[s] < want) throw new CalendarError('calendar_not_confirmed', `The ${y} calendar is ${s}, not ${require}: no official notice has been seen for that year yet.`);
  }
}

// The next working day after `iso` (or on it, with inclusive), with the days skipped.
export function nextWorkingDay(cal, iso, { inclusive = false, direction = 1 } = {}) {
  parseDate(iso);
  let d = inclusive ? iso : addDays(iso, direction);
  const skipped = [];
  for (let i = 0; i < 400; i++) {
    const info = dayInfo(cal, d);
    if (info.working) return { date: d, info, skipped };
    skipped.push({ date: d, reason: info.reason, ...(info.holidays ? { name: info.holidays[0].name } : {}) });
    d = addDays(d, direction);
  }
  throw new CalendarError('no_working_day', `No working day within 400 days of ${iso}`);
}

// The date `n` working days after `iso` (before it when n < 0). The start date itself is
// not counted, so adding 1 to a Friday gives the next working day, usually Monday.
export function addWorkingDays(cal, iso, n) {
  parseDate(iso);
  if (!Number.isInteger(n) || Math.abs(n) > 2500) throw new CalendarError('bad_days', 'days must be a whole number between -2500 and 2500', 400);
  if (n === 0) return { date: iso, info: dayInfo(cal, iso), skipped: [] };
  const step = n > 0 ? 1 : -1;
  let d = iso;
  const skipped = [];
  for (let left = Math.abs(n); left > 0;) {
    d = addDays(d, step);
    const info = dayInfo(cal, d);
    if (info.working) left--;
    else if (info.reason !== 'weekend') skipped.push({ date: d, reason: info.reason, ...(info.holidays ? { name: info.holidays[0].name } : {}) });
  }
  return { date: d, info: dayInfo(cal, d), skipped };
}

// Working days from start to end, both included, with the holidays and make-up days in the range.
export function countWorkingDays(cal, start, end) {
  parseDate(start, 'start');
  parseDate(end, 'end');
  if (end < start) throw new CalendarError('bad_range', 'end must not be before start', 400);
  inRange(cal, start);
  inRange(cal, end);
  if ((Date.parse(end) - Date.parse(start)) / 864e5 > MAX_SPAN_DAYS) throw new CalendarError('bad_range', 'range is longer than ten years', 400);
  let working = 0, weekend = 0, total = 0;
  const daysOff = [], makeup = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    total++;
    const info = dayInfo(cal, d);
    if (info.working) working++;
    if (info.reason === 'weekend') weekend++;
    else if (!info.working) daysOff.push({ date: d, reason: info.reason, name: info.holidays?.[0]?.name });
    if (info.reason === 'makeup_workday') makeup.push(d);
  }
  return { start, end, calendar_days: total, working_days: working, weekend_days: weekend, days_off: daysOff, makeup_workdays: makeup };
}

// Statuses of the years a request touched, so answers say how firm they are.
export function statusesBetween(cal, a, b) {
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  const out = {};
  for (let y = Number(lo.slice(0, 4)); y <= Number(hi.slice(0, 4)); y++) out[y] = cal.years.get(y)?.status ?? 'predicted';
  return out;
}

// Working days in one calendar year, from that year's day rows.
export function workingDaysOf(year, weekend, days) {
  const wk = new Set(weekend.map(Number));
  const off = new Set(days.filter((d) => DAY_OFF_KINDS.has(d.kind)).map((d) => d.date));
  const work = new Set(days.filter((d) => d.kind === 'makeup_workday').map((d) => d.date));
  let n = 0;
  for (let d = `${year}-01-01`; d.startsWith(String(year)); d = addDays(d, 1)) if (work.has(d) || (!wk.has(isoWeekday(d)) && !off.has(d))) n++;
  return n;
}
