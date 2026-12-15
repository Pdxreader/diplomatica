// Business-day calendars (build time): the calendar_day table of the business-day spec.
//
// Two layers, both in datasets/:
//   public-holidays/calendar/{id}.json            python-holidays rules, status "predicted"
//   cn-state-council-holidays/calendar/{id}.json  official notices, status "gazetted"
// For a place and year with an official notice, the notice's rows replace the library's;
// the library rows are kept under `superseded` so the change can be checked.
// Every day row carries source_id, license_id and status, and every year names its source.
import fs from 'node:fs';
import path from 'node:path';
import { getEntity, getSources, getLicenses, SITE } from './data.js';
import { workingDaysOf } from './workdays.js';

const ROOT = process.cwd();
const LIB_DIR = 'datasets/public-holidays/calendar';
const OFFICIAL_DIRS = ['datasets/cn-state-council-holidays/calendar'];
const ISO_DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const listJson = (dir) => (fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.json')).sort() : []);

const sourceRef = (id) => {
  const s = getSources().get(id);
  const l = s && getLicenses().get(s.license_id);
  return s ? { id, name: s.short_name ?? s.publisher, publisher: s.publisher, dataset: s.dataset, url: s.url, license: l ? { id: l.id, name: l.name, url: l.url } : null } : { id };
};

let cache;
export function getCalendars() {
  if (cache) return cache;
  cache = new Map();
  const official = new Map();
  for (const dir of OFFICIAL_DIRS) for (const f of listJson(dir)) { const c = readJson(`${dir}/${f}`); official.set(c.entity_id, c); }
  for (const f of listJson(LIB_DIR)) {
    const lib = readJson(`${LIB_DIR}/${f}`);
    const e = getEntity(lib.entity_id);
    if (!e) continue;
    const off = official.get(lib.entity_id);
    const offYears = new Map((off?.notices ?? []).map((n) => [n.year, n]));
    const libRow = (d) => ({ ...d, status: lib.status, source_id: lib.source_id, license_id: lib.license_id });
    const days = [], superseded = [];
    for (const d of lib.days) (offYears.has(+d.date.slice(0, 4)) ? superseded : days).push(libRow(d));
    for (const d of off?.days ?? []) if (lib.years.includes(+d.date.slice(0, 4))) days.push({ ...d, source_id: off.source_id, license_id: off.license_id });
    days.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
    const years = lib.years.map((y) => {
      const n = offYears.get(y);
      const inYear = days.filter((d) => d.date.startsWith(String(y)));
      const base = { year: y, working_days: workingDaysOf(y, lib.weekend, inYear), makeup_workdays: inYear.filter((d) => d.kind === 'makeup_workday').length };
      return n
        ? { ...base, status: n.status, source_id: off.source_id, license_id: off.license_id, notice: { title: n.title, title_en: n.title_en, number: n.number, published: n.published, url: n.url } }
        : { ...base, status: lib.status, source_id: lib.source_id, license_id: lib.license_id, release: lib.release };
    });
    const srcIds = [...new Set(years.map((y) => y.source_id))];
    cache.set(e.id, {
      entity: { id: e.id, name: e.name, iso2: e.iso2 ?? null, iso3: e.iso3 ?? null },
      subdivision: lib.subdivision,
      weekend: lib.weekend, weekend_names: lib.weekend.map((d) => ISO_DAYS[d]),
      coverage: { from: `${lib.years[0]}-01-01`, to: `${lib.years.at(-1)}-12-31` },
      as_of: lib.as_of,
      years, days, superseded,
      sources: Object.fromEntries(srcIds.map((id) => [id, sourceRef(id)])),
    });
  }
  return cache;
}
export const getCalendar = (id) => getCalendars().get(id) ?? null;

// The JSON served at /v1/calendars/{id}.json.
export function calendarApi(id) {
  const c = getCalendar(id);
  if (!c) return null;
  const confirmed = c.years.filter((y) => y.status !== 'predicted').map((y) => y.year);
  return {
    ...c,
    url: `${SITE}/v1/calendars/${id}.json`,
    notes: [
      'Only days that differ from the normal week are listed: holiday, observed (a weekday off for a holiday on the weekend), bridge (a weekday off from a weekend swap) and makeup_workday (a weekend day that is worked). Every other day is a working day unless it falls on the weekend.',
      'status per day and per year: predicted (computed from holiday rules), announced (official notice seen) or gazetted (published official act).',
      c.subdivision ? `National calendar for ${c.subdivision}; other regions can have different holidays.` : 'National public holidays only; regional holidays are not included.',
    ],
    cite: `${c.entity.name} business-day calendar ${c.years[0].year}-${c.years.at(-1).year}${confirmed.length ? ` (official notice for ${confirmed.join(', ')})` : ''}. Diplomatica Factbook, ${SITE}/v1/calendars/${id}.json, from ${Object.values(c.sources).map((s) => s.name).join(' and ')}.`,
  };
}

// /v1/calendars/status.json: how firm each place's calendar is, year by year.
export function calendarStatus() {
  return [...getCalendars().values()].map((c) => ({
    id: c.entity.id, name: c.entity.name, iso2: c.entity.iso2, iso3: c.entity.iso3,
    years: Object.fromEntries(c.years.map((y) => [y.year, y.status])),
    working_days: Object.fromEntries(c.years.map((y) => [y.year, y.working_days])),
    makeup_workdays: c.years.some((y) => y.makeup_workdays > 0),
  }));
}

// When each place's next official notice is expected (only places with yearly notices).
export const NEXT_NOTICE = { china: 'The State Council publishes the next year\'s holiday notice in late October or early November.' };
