// Business-day calendars: official notices stay in sync with their dataset, China's notice
// agrees with python-holidays where both exist, the date math is right, and the API handler
// answers from the built calendars.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildNotices, calendarJson } from '../scripts/build-calendar-notices.mjs';
import { getCalendar, calendarApi } from '../src/lib/calendars.js';
import { makeCalendar, dayInfo, nextWorkingDay, addWorkingDays, countWorkingDays, checkRequire, parseWeekend, parseDate, CalendarError } from '../src/lib/workdays.js';
import { createWorkdays } from '../src/api/workdays.js';
import { TEST_ENV, KEY_BUILDER, withKey } from './lib/test-keys.mjs';
import { workdayStrings, workdayLangs } from '../src/i18n/workdays.js';

const DIR = 'datasets/cn-state-council-holidays';
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const DIST = path.join(process.cwd(), 'dist');
const built = fs.existsSync(path.join(DIST, 'v1/calendars/china.json'));

test('official notice dataset matches notices.json (run npm run build:notices)', () => {
  const { calendars, observations } = buildNotices(readJson(`${DIR}/notices.json`), readJson(`${DIR}/source.json`).last_checked);
  for (const [id, cal] of calendars) assert.equal(fs.readFileSync(`${DIR}/calendar/${id}.json`, 'utf8'), calendarJson(cal), id);
  for (const [id, rows] of observations) assert.deepEqual(readJson(`${DIR}/observations/${id}.json`), JSON.parse(JSON.stringify(rows)), id);
});

test('China 2026 from the State Council notice matches python-holidays', () => {
  const c = getCalendar('china');
  const off = (rows) => rows.filter((d) => d.date.startsWith('2026') && d.kind !== 'holiday').map((d) => `${d.date} ${d.kind === 'makeup_workday' ? 'work' : 'off'}`).sort();
  const official = c.days.filter((d) => d.date.startsWith('2026'));
  const lib = c.superseded.filter((d) => d.date.startsWith('2026'));
  assert.ok(lib.length > 0, 'library rows for 2026 are kept as superseded');
  assert.deepEqual(off(official), off(lib));
  assert.equal(c.years.find((y) => y.year === 2026).working_days, 248);
});

test('China 2027 has 248 working days and the notice’s five make-up days', () => {
  const y = getCalendar('china').years.find((x) => x.year === 2027);
  assert.equal(y.status, 'gazetted');
  assert.equal(y.working_days, 248);
  assert.match(y.notice.number, /国办发明电〔2026〕10号/);
  const mk = getCalendar('china').days.filter((d) => d.date.startsWith('2027') && d.kind === 'makeup_workday').map((d) => d.date);
  assert.deepEqual(mk, ['2027-01-31', '2027-02-14', '2027-05-08', '2027-09-26', '2027-10-09']);
});

test('every calendar year names a source and licence', () => {
  for (const id of ['china', 'united-states', 'japan', 'united-kingdom']) {
    const c = calendarApi(id);
    assert.ok(c, id);
    for (const y of c.years) { assert.ok(c.sources[y.source_id]?.license?.url, `${id} ${y.year}`); assert.ok(['predicted', 'announced', 'gazetted'].includes(y.status)); }
    for (const d of c.days) assert.ok(d.source_id && d.license_id && d.status, `${id} ${d.date}`);
  }
});

test('business-day math', () => {
  const cal = makeCalendar(calendarApi('china'));
  assert.equal(dayInfo(cal, '2027-01-31').reason, 'makeup_workday');
  assert.equal(dayInfo(cal, '2027-01-31').working, true);
  assert.equal(dayInfo(cal, '2027-02-08').working, false);
  assert.equal(nextWorkingDay(cal, '2027-02-05').date, '2027-02-14');
  assert.equal(nextWorkingDay(cal, '2027-02-15', { direction: -1 }).date, '2027-02-14');
  assert.equal(addWorkingDays(cal, '2027-09-30', 3).date, '2027-10-11');
  assert.equal(addWorkingDays(cal, '2027-10-11', -1).date, '2027-10-09');
  assert.equal(countWorkingDays(cal, '2027-01-01', '2027-12-31').working_days, 248);
  // A different weekend changes the answer.
  const fs6 = makeCalendar(calendarApi('china'), { weekend: parseWeekend('fri,sat') });
  assert.equal(dayInfo(fs6, '2027-03-07').working, true);
  assert.equal(dayInfo(fs6, '2027-03-05').working, false);
});

test('date errors and the require option', () => {
  const cal = makeCalendar(calendarApi('china'));
  assert.throws(() => parseDate('2027-02-30'), CalendarError);
  assert.throws(() => dayInfo(cal, '2040-01-01'), (e) => e.code === 'out_of_range');
  assert.doesNotThrow(() => checkRequire(cal, '2027-01-01', '2027-12-31', 'gazetted'));
  assert.throws(() => checkRequire(cal, '2027-12-01', '2028-01-10', 'confirmed'), (e) => e.code === 'calendar_not_confirmed' && e.status === 422);
  assert.throws(() => parseWeekend('funday'), CalendarError);
});

test('workday API handler answers from the built calendars', { skip: !built && 'no dist/ build' }, async () => {
  const handle = createWorkdays(async (p) => readJson(path.join(DIST, p)), TEST_ENV, () => Date.parse('2026-12-18T00:00:00Z'));
  const get = async (u, key = KEY_BUILDER) => { const r = await handle(new Request(`https://diplomatica.io${u}`, key ? withKey(key) : {})); return { status: r.status, body: await r.json(), plan: r.headers.get('x-diplomatica-plan') }; };
  // Business-day math is a paid feature: no key gets 401 with the pricing link; the help stays open.
  const anon = await get('/v1/workdays/CN/check?date=2027-01-31', null);
  assert.equal(anon.status, 401);
  assert.equal(anon.body.error.code, 'api_key_required');
  assert.match(anon.body.error.message, /pricing/);
  assert.equal((await get('/v1/workdays', null)).status, 200);
  const chk = await get('/v1/workdays/CN/check?date=2027-01-31');
  assert.equal(chk.status, 200);
  assert.equal(chk.plan, 'builder');
  assert.equal(chk.body.working, true);
  assert.equal(chk.body.calendar.status['2027'], 'gazetted');
  assert.equal((await get('/v1/workdays/chn/add?date=2027-09-30&days=3')).body.result, '2027-10-11');
  assert.equal((await get('/v1/workdays/china/between?start=2027-01-01&end=2027-12-31')).body.working_days, 248);
  assert.equal((await get('/v1/workdays/atlantis/check?date=2027-01-01')).status, 404);
  assert.equal((await get('/v1/workdays/china/check?date=2028-05-01&require=confirmed')).status, 422);
  const batch = await handle(new Request('https://diplomatica.io/v1/workdays/batch', { method: 'POST', headers: { authorization: `Bearer ${KEY_BUILDER}` }, body: JSON.stringify({ requests: [{ country: 'china', op: 'check', date: '2027-01-31' }, { country: 'xx', op: 'check', date: '2027-01-31' }] }) }));
  const b = await batch.json();
  assert.equal(b.count, 2);
  assert.deepEqual(b.results.map((r) => r.ok), [true, false]);
});

test('business-day page strings have the same keys in every language', () => {
  const keys = Object.keys(workdayStrings('en')).sort();
  assert.equal(workdayLangs().length, 9);
  for (const l of workdayLangs()) assert.deepEqual(Object.keys(workdayStrings(l)).sort(), keys, l);
});
