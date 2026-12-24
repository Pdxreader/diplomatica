#!/usr/bin/env node
// Refreshes datasets/iana-tz/ (time zones, UTC offset, daylight saving) and
// datasets/public-holidays/ (national public holidays for this year and next, business-day
// calendars, and regional calendars for states and provinces).
// The facts are computed by scripts/refresh/time_holidays.py from two pinned Python
// packages (scripts/refresh/requirements.txt): tzdata, the IANA tz database (public
// domain), and holidays (MIT). Nothing is fetched at build time.
//
//   pip install -r scripts/refresh/requirements.txt
//   npm run refresh:time              (this year and next)
//   npm run refresh:time -- 2027 2028 (given years; tz facts use the first)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { writeObservations, ROOT } from './lib.mjs';

const py = process.env.PYTHON || 'python3';
const out = JSON.parse(execFileSync(py, [path.join(ROOT, 'scripts/refresh/time_holidays.py'), ...process.argv.slice(2)], { maxBuffer: 64 << 20, encoding: 'utf8' }));
const group = (rows) => {
  const m = new Map();
  for (const r of rows) { if (!m.has(r.entity_id)) m.set(r.entity_id, []); m.get(r.entity_id).push(r); }
  return m;
};
// tz facts describe the current year; a new year's run replaces last year's row.
const tz = writeObservations('iana-tz', group(out.tz), { keyOf: (r) => r.field_key, preserve: ['retrieved_at', 'as_of'] });
const hol = writeObservations('public-holidays', group(out.holidays), { preserve: ['retrieved_at', 'as_of'] });
// Which years an official list confirms (datasets/official-holiday-notices/notices.json).
writeObservations('official-holiday-notices', group(out.official));
// One day per line keeps the files small and the git diffs readable.
export const calendarJson = (cal) => {
  const { days, ...head } = cal;
  return `${JSON.stringify(head, null, 1).replace(/\n}$/, ',\n "days": [\n')}${days.map((d) => `  ${JSON.stringify(d)}`).join(',\n')}\n ]\n}\n`;
};
// One region per block and one day per line, for readable diffs.
export const subdivisionJson = (sub) => {
  const { subdivisions, ...head } = sub;
  const day = (d) => `    ${JSON.stringify(d)}`;
  const region = ({ add, remove, ...r }) => `  {${JSON.stringify(r).slice(1, -1)},\n   "add": [${add.length ? `\n${add.map(day).join(',\n')}\n   ` : ''}],\n   "remove": [${remove.length ? `\n${remove.map(day).join(',\n')}\n   ` : ''}]}`;
  return `${JSON.stringify(head, null, 1).replace(/\n}$/, ',\n "subdivisions": [\n')}${subdivisions.map(region).join(',\n')}\n ]\n}\n`;
};
// Business-day calendars: one file per place in datasets/public-holidays/calendar/.
// An unchanged calendar keeps its old as_of, so a monthly run only shows real changes.
const calDir = path.join(ROOT, 'datasets/public-holidays/calendar');
fs.mkdirSync(calDir, { recursive: true });
let calChanged = 0;
const keepCal = new Set();
for (const [id, cal] of Object.entries(out.calendars)) {
  const file = path.join(calDir, `${id}.json`);
  keepCal.add(`${id}.json`);
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  const same = old && JSON.stringify(old.days) === JSON.stringify(cal.days) && JSON.stringify(old.weekend) === JSON.stringify(cal.weekend) && JSON.stringify(old.years) === JSON.stringify(cal.years) && JSON.stringify(old.notices ?? {}) === JSON.stringify(cal.notices);
  if (same) continue;
  calChanged++;
  fs.writeFileSync(file, calendarJson(cal));
}
for (const f of fs.readdirSync(calDir)) if (f.endsWith('.json') && !keepCal.has(f)) fs.rmSync(path.join(calDir, f));
console.log(`business-day calendars: ${keepCal.size} places, ${calChanged} changed`);
// Regional calendars (states, provinces, cantons...): one file per country in
// datasets/public-holidays/subdivisions/, each region stored as differences from the
// national calendar. src/lib/subdivisions.js merges them back.
const subDir = path.join(ROOT, 'datasets/public-holidays/subdivisions');
fs.mkdirSync(subDir, { recursive: true });
let subChanged = 0, subRegions = 0;
const keepSub = new Set();
for (const [id, sub] of Object.entries(out.subdivisions ?? {})) {
  const file = path.join(subDir, `${id}.json`);
  keepSub.add(`${id}.json`);
  subRegions += sub.subdivisions.length;
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  if (old && JSON.stringify(old.subdivisions) === JSON.stringify(sub.subdivisions) && JSON.stringify(old.years) === JSON.stringify(sub.years)) continue;
  subChanged++;
  fs.writeFileSync(file, subdivisionJson(sub));
}
for (const f of fs.readdirSync(subDir)) if (f.endsWith('.json') && !keepSub.has(f)) fs.rmSync(path.join(subDir, f));
console.log(`regional calendars: ${keepSub.size} countries, ${subRegions} regions, ${subChanged} changed`);
console.log(`iana-tz (${out.meta.tz_version}): ${tz.total} rows, ${tz.changed} changed, ${tz.entities} places`);
console.log(`public-holidays (python-holidays ${out.meta.holidays_version}, ${out.meta.years.join(', ')}): ${hol.total} rows, ${hol.changed} changed, ${hol.entities} places`);
