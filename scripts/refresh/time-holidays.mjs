#!/usr/bin/env node
// Refreshes datasets/iana-tz/ (time zones, UTC offset, daylight saving) and
// datasets/public-holidays/ (national public holidays for this year and next).
// The facts are computed by scripts/refresh/time_holidays.py from two pinned Python
// packages (scripts/refresh/requirements.txt): tzdata, the IANA tz database (public
// domain), and holidays (MIT). Nothing is fetched at build time.
//
//   pip install -r scripts/refresh/requirements.txt
//   npm run refresh:time              (this year and next)
//   npm run refresh:time -- 2027 2028 (given years; tz facts use the first)
import { execFileSync } from 'node:child_process';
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
console.log(`iana-tz (${out.meta.tz_version}): ${tz.total} rows, ${tz.changed} changed, ${tz.entities} places`);
console.log(`public-holidays (python-holidays ${out.meta.holidays_version}, ${out.meta.years.join(', ')}): ${hol.total} rows, ${hol.changed} changed, ${hol.entities} places`);
