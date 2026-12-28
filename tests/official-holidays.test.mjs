// Official 2027 holiday lists, entered from the published notices, against the calendars we serve.
// Compared on working days: a holiday on a rest day does not change any business-day answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calendarApi, getSubdivisionFile, subdivisionsApi, regionCalendars, getCalendar } from '../src/lib/calendars.js';
import { makeCalendar, checkRequire, isoWeekday, DAY_OFF_KINDS } from '../src/lib/workdays.js';

const Y = 2027;
const region = (id, code) => regionCalendars(id).find((x) => x.region.code === code).calendar;
const offDays = (c, y = Y) => [...new Set(c.days.filter((d) => d.date.startsWith(String(y)) && DAY_OFF_KINDS.has(d.kind) && !c.weekend.includes(isoWeekday(d.date))).map((d) => d.date.slice(5)))].sort();
const status = (c, y = Y) => c.years.find((x) => x.year === y).status;
// "01-01 03-26" -> weekday dates only, with the calendar's own weekend.
const list = (c, s, y = Y) => s.split(/\s+/).filter((d) => !c.weekend.includes(isoWeekday(`${y}-${d}`))).sort();
const same = (c, s, label, y = Y) => assert.deepEqual(offDays(c, y), list(c, s, y), label);

test('Spain: every region matches the BOE list for 2027', () => {
  const all = '01-01 01-06 03-26 05-01 10-12 11-01 12-06 12-08 12-25';
  const extra = {
    AN: '03-01 03-25 08-16', AR: '03-25 04-23 08-16', AS: '03-25 08-16 09-08', IB: '03-01 03-25 03-29', CN: '03-25 08-16', CB: '03-25 07-28 09-15',
    CM: '03-25 05-27 05-31', CL: '03-25 04-23 08-16', CT: '03-29 06-24 09-11', EX: '03-25 09-08 10-11', GA: '03-19 03-25 05-17', MD: '03-19 03-25 08-16',
    MC: '03-19 03-25 06-09', NC: '03-19 03-25 03-29', PV: '03-25 03-29 10-07', RI: '03-25 03-29 06-09', VC: '03-19 03-29 10-09', CE: '03-25 05-17 08-05', ML: '03-10 03-25 05-17',
  };
  for (const [code, days] of Object.entries(extra)) { const c = region('spain', code); same(c, `${all} ${days}`, code); assert.equal(status(c), 'gazetted', code); }
  same(getCalendar('spain'), all, 'national');
  assert.equal(status(region('spain', 'Barcelona')), 'predicted');
});

test('United Kingdom matches GOV.UK for 2027 and 2028', () => {
  const ew = { 2027: '01-01 03-26 03-29 05-03 05-31 08-30 12-27 12-28', 2028: '01-03 04-14 04-17 05-01 05-29 08-28 12-25 12-26' };
  const sct = { 2027: '01-01 01-04 03-26 05-03 05-31 08-02 11-30 12-27 12-28', 2028: '01-03 01-04 04-14 05-01 05-29 08-07 11-30 12-25 12-26' };
  const nir = { 2027: `${ew[2027]} 03-17 07-12`, 2028: `${ew[2028]} 03-17 07-12` };
  for (const y of [2027, 2028]) {
    same(getCalendar('united-kingdom'), ew[y], `ENG ${y}`, y);
    same(region('united-kingdom', 'SCT'), sct[y], `SCT ${y}`, y);
    same(region('united-kingdom', 'NIR'), nir[y], `NIR ${y}`, y);
    for (const c of [getCalendar('united-kingdom'), region('united-kingdom', 'SCT'), region('united-kingdom', 'WLS')]) assert.equal(status(c, y), 'announced');
  }
});

test('Australia matches the Fair Work Ombudsman list', () => {
  const all = '01-01 01-26 03-26 03-29 12-27 12-28';
  const extra = { ACT: '03-08 04-26 05-31 06-14 10-04', NSW: '04-26 06-14 10-04', NT: '04-26 05-03 06-14 08-02', QLD: '04-26 05-03 10-04', Brisbane: '04-26 05-03 08-11 10-04', SA: '03-08 06-14 10-04', TAS: '03-08 06-14', WA: '03-01 04-26 06-07 09-27' };
  for (const [code, days] of Object.entries(extra)) { const c = region('australia', code); same(c, `${all} ${days}`, code); assert.equal(status(c), 'announced', code); }
  assert.equal(status(region('australia', 'VIC')), 'predicted', 'the AFL Grand Final date is not set');
});

test('New Zealand matches Employment New Zealand, and every region has an anniversary day', () => {
  const all = '01-01 01-04 02-08 03-26 03-29 04-26 06-07 06-25 10-25 12-27 12-28';
  same(getCalendar('new-zealand'), all, 'national');
  const extra = { AUK: '02-01', TKI: '03-08', HKB: '10-22', WGN: '01-25', MBH: '11-01', NSN: '02-01', CAN: '11-12', 'South Canterbury': '09-27', WTC: '11-29', OTA: '03-22', STL: '03-30', CIT: '11-29', WKO: '02-01', BOP: '02-01', GIS: '02-01', TAS: '02-01', MWT: '01-25' };
  for (const [code, d] of Object.entries(extra)) same(region('new-zealand', code), `${all} ${d}`, code);
});

test('other national lists for 2027', () => {
  const L = {
    'united-states': '01-01 01-18 02-15 05-31 06-18 07-05 09-06 10-11 11-11 11-25 12-24 12-31',
    india: '01-26 03-10 03-23 03-26 04-15 04-19 05-17 05-20 06-16 08-25 10-29',
    andorra: '01-01 01-06 02-08 03-26 03-29 05-17 09-08 11-01 12-08',
    bhutan: '01-08 02-08 02-22 02-23 04-16 05-20 07-13 08-06 09-24 11-01 11-11 12-17',
    macau: '01-01 02-08 04-05 09-16 10-01 10-08 12-20',
    malaysia: '02-08 03-10 03-11 05-17 05-20 06-07 06-08 08-16 08-31 09-16',
    austria: '01-01 01-06 03-29 05-06 05-17 05-27 10-26 11-01 12-08',
    belgium: '01-01 03-29 05-06 05-17 07-21 11-01 11-11',
    finland: '01-01 01-06 03-26 03-29 05-06 06-25 12-06 12-24',
    france: '01-01 03-29 05-06 05-17 07-14 11-01 11-11',
    germany: '01-01 03-26 03-29 05-06 05-17',
    italy: '01-01 01-06 03-29 06-02 10-04 11-01 12-08',
    norway: '01-01 03-25 03-26 03-29 05-06 05-17',
    poland: '01-01 01-06 03-29 05-03 05-27 11-01 11-11 12-24',
    slovakia: '01-01 01-06 03-26 03-29 07-05 09-15 11-01 12-24',
  };
  for (const [id, days] of Object.entries(L)) { const c = getCalendar(id); same(c, days, id); assert.equal(status(c), 'announced', id); }
});

test('India lists only the days in the Central Government circular, weekends included', () => {
  const got = [...new Set(getCalendar('india').days.filter((d) => d.date.startsWith('2027')).map((d) => d.date.slice(5)))].sort();
  assert.deepEqual(got, '01-26 03-10 03-23 03-26 04-15 04-19 05-17 05-20 06-16 08-15 08-25 10-02 10-09 10-29 11-14 12-25'.split(' '));
  // States keep their own days.
  assert.ok(region('india', 'MH').days.some((d) => d.date === '2027-04-14'));
});

test('regions checked one by one', () => {
  same(region('united-states', 'GA'), '01-01 01-18 03-26 05-31 06-18 07-05 09-06 10-11 11-11 11-25 11-26 12-23 12-24 12-31', 'Georgia');
  same(region('saint-helena-ascension-and-tristan-da-cunha', 'HL'), '01-01 03-26 03-29 05-17 05-21 08-30 11-12 12-27 12-28', 'St Helena');
  const ca = region('united-states', 'CA').days;
  assert.ok(ca.some((d) => d.date === '2027-03-31' && d.name === 'Farmworkers Day'));
  assert.ok(!ca.some((d) => d.name === 'Diwali' || d.name === 'Cesar Chavez Day' && d.date > '2026'));
  // Kedah, Kelantan and Terengganu rest on Friday and Saturday, so Sunday 6 June is not moved.
  for (const code of ['02', '03', '11']) assert.ok(!offDays(region('malaysia', code)).includes('06-08'), code);
});

test('a confirmed year needs an official list, and a region is not confirmed by its country alone', () => {
  const { notices, corrections } = JSON.parse(fs.readFileSync('datasets/official-holiday-notices/notices.json', 'utf8'));
  for (const n of notices) assert.ok(n.url.startsWith('https://') && n.publisher && n.title_en && n.checked && ['announced', 'gazetted'].includes(n.status), `${n.entity_id} ${n.year}`);
  for (const c of corrections) assert.ok(c.reason && c.source.url, c.iso2);
  assert.equal(status(getCalendar('argentina')), 'predicted');
  const by = region('germany', 'BY');
  assert.equal(status(by), 'predicted');
  assert.equal(by.years.find((y) => y.year === Y).national_status, 'announced');
  assert.throws(() => checkRequire(makeCalendar(by), '2027-01-01', '2027-02-01', 'confirmed'), (e) => e.code === 'calendar_not_confirmed');
  assert.doesNotThrow(() => checkRequire(makeCalendar(region('spain', 'MD')), '2027-01-01', '2027-02-01', 'gazetted'));
  // Every row names a source the calendar lists.
  for (const id of ['spain', 'bhutan', 'malaysia', 'united-states']) {
    const c = calendarApi(id);
    for (const d of c.days) assert.ok(c.sources[d.source_id], `${id} ${d.date}`);
    for (const r of regionCalendars(id)) for (const d of r.calendar.days) assert.ok(r.calendar.sources[d.source_id]?.license, `${r.place} ${d.date}`);
  }
  assert.ok(subdivisionsApi('spain').subdivisions.find((r) => r.code === 'MD').confirmed_years[Y].url);
  assert.ok(getSubdivisionFile('spain'));
});
