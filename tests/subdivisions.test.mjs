// Regional (state and province) business-day calendars: the stored differences merge back
// into the right calendars, the API handler and MCP tools answer for a region, and every
// regional row still carries a source, licence and status.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calendarApi, calendarStatus, getSubdivisionFiles, subdivisionsApi, regionCalendars } from '../src/lib/calendars.js';
import { findSubdivision, splitPlace, mergeSubdivision } from '../src/lib/subdivisions.js';
import { makeCalendar, dayInfo, countWorkingDays, addWorkingDays } from '../src/lib/workdays.js';
import { createWorkdays } from '../src/api/workdays.js';

const status = { data: calendarStatus() };
// Serves the API files straight from the build-time functions, so no dist/ build is needed.
const loadJson = async (p) => {
  if (p === '/v1/calendars/status.json') return status;
  let m = p.match(/^\/v1\/calendars\/([a-z0-9-]+)\/subdivisions\.json$/);
  if (m) return subdivisionsApi(m[1]) ?? Promise.reject(new Error('404'));
  m = p.match(/^\/v1\/calendars\/([a-z0-9-]+)\.json$/);
  if (m) return calendarApi(m[1]) ?? Promise.reject(new Error('404'));
  throw new Error(`404 ${p}`);
};
const handle = createWorkdays(loadJson);
const get = async (u) => { const r = await handle(new Request(`https://diplomatica.io${u}`)); return { status: r.status, body: await r.json() }; };
const region = (id, code) => regionCalendars(id).find((x) => x.region.code === code);

test('regional files exist for the big federal countries and cite their source', () => {
  const files = getSubdivisionFiles();
  for (const id of ['united-states', 'canada', 'australia', 'germany', 'india', 'brazil', 'spain', 'switzerland', 'united-kingdom', 'malaysia']) assert.ok(files.has(id), id);
  assert.ok(files.get('united-states').subdivisions.length >= 50);
  for (const [id, f] of files) {
    assert.equal(f.license_id, 'mit', id);
    assert.ok(fs.existsSync(`datasets/${f.source_id}/source.json`), id);
    for (const r of f.subdivisions) { assert.ok(r.code && r.name, `${id} ${r.code}`); assert.ok(Array.isArray(r.add) && Array.isArray(r.remove)); }
  }
  // The file count stays small: one per country, not one per region (Cloudflare's file cap).
  assert.ok(files.size < 60, `${files.size} regional files`);
});

test('a region merges back from its differences', () => {
  const ca = region('united-states', 'CA').calendar;
  const days = (d) => ca.days.filter((x) => x.date === d).map((x) => x.name);
  assert.ok(days('2027-03-31').includes('Cesar Chavez Day'));
  assert.ok(!ca.days.some((x) => x.name === 'Columbus Day'), 'California does not keep Columbus Day');
  assert.ok(days('2027-11-26').includes('Day After Thanksgiving'));
  for (const d of ca.days) assert.ok(d.source_id && d.license_id && d.status, d.date);
  assert.ok(ca.days.filter((d) => d.regional).length > 0);
  // Merging a region with no differences gives the national calendar back.
  const nat = calendarApi('poland');
  const pl = subdivisionsApi('poland');
  const same = pl.subdivisions.find((r) => !r.add.length && !r.remove.length);
  if (same) assert.deepEqual(mergeSubdivision(nat, pl, same).days, nat.days);
});

test('regional weekends: Kedah works Sunday, rests Friday', () => {
  const kedah = makeCalendar(region('malaysia', '02').calendar);
  assert.equal(dayInfo(kedah, '2027-03-05').reason, 'weekend'); // Friday
  assert.equal(dayInfo(kedah, '2027-03-07').working, true); // Sunday
  const kl = makeCalendar(calendarApi('malaysia'));
  assert.equal(dayInfo(kl, '2027-03-07').reason, 'weekend');
});

test('German states differ on Reformation Day and Corpus Christi', () => {
  const by = makeCalendar(region('germany', 'BY').calendar);
  const be = makeCalendar(region('germany', 'BE').calendar);
  const bb = makeCalendar(region('germany', 'BB').calendar);
  assert.equal(dayInfo(by, '2027-05-27').working, false, 'Corpus Christi in Bavaria');
  assert.equal(dayInfo(be, '2027-05-27').working, true, 'not in Berlin');
  assert.equal(dayInfo(bb, '2027-10-31').reason, 'holiday', 'Reformation Day in Brandenburg');
  assert.ok(countWorkingDays(by, '2027-01-01', '2027-12-31').working_days < countWorkingDays(be, '2027-01-01', '2027-12-31').working_days + 3);
});

test('finding regions by code, ISO 3166-2 code and name', () => {
  const us = subdivisionsApi('united-states');
  assert.equal(findSubdivision(us, 'ca').code, 'CA');
  assert.equal(findSubdivision(us, 'US-CA').code, 'CA');
  assert.equal(findSubdivision(us, 'California').code, 'CA');
  assert.equal(findSubdivision(subdivisionsApi('germany'), 'Bayern').code, 'BY');
  assert.equal(findSubdivision(us, 'Atlantis'), null);
  assert.deepEqual(splitPlace('US-CA'), { country: 'US', region: 'CA' });
  assert.equal(splitPlace('united-states'), null);
  assert.equal(splitPlace('bosnia-and-herzegovina'), null);
});

test('workday API answers for a state or province', async () => {
  let r = await get('/v1/workdays/US-CA/check?date=2027-03-31');
  assert.equal(r.status, 200);
  assert.equal(r.body.working, false);
  assert.equal(r.body.region.place, 'US-CA');
  assert.match(r.body.cite, /California/);
  r = await get('/v1/workdays/united-states/check?date=2027-03-31');
  assert.equal(r.body.working, true, 'nationally a working day');
  r = await get('/v1/workdays/canada/check?date=2027-06-24&region=QC');
  assert.equal(r.body.working, false, 'Saint-Jean-Baptiste in Quebec');
  r = await get('/v1/workdays/DE-BY/calendar?year=2027');
  assert.equal(r.status, 200);
  assert.ok(r.body.days.every((d) => d.date.startsWith('2027')));
  assert.ok(r.body.days.some((d) => d.regional));
  r = await get('/v1/workdays/GB-ENG/check?date=2027-03-17');
  assert.equal(r.body.working, true, 'England follows the national (England and Wales) calendar');
  r = await get('/v1/workdays/GB-NIR/check?date=2027-03-17');
  assert.equal(r.body.working, false, "Saint Patrick's Day in Northern Ireland");
  r = await get('/v1/workdays/US-ZZ/check?date=2027-03-31');
  assert.equal(r.status, 404);
  assert.equal(r.body.error.code, 'unknown_region');
  r = await get('/v1/workdays/japan/check?date=2027-03-31&region=13');
  assert.equal(r.body.error.code, 'unknown_region');
});

test('batch requests can name a region', async () => {
  const res = await handle(new Request('https://diplomatica.io/v1/workdays/batch', { method: 'POST', body: JSON.stringify({ requests: [{ country: 'australia', region: 'VIC', op: 'add', date: '2027-03-05', days: 1 }] }) }));
  const body = await res.json();
  assert.equal(body.results[0].ok, true);
  assert.equal(body.results[0].region.code, 'VIC');
  // Labour Day in Victoria is the second Monday of March (8 March 2027).
  assert.equal(body.results[0].result, '2027-03-09');
});

test('status.json counts regions per country', () => {
  assert.ok(status.data.find((c) => c.id === 'united-states').subdivisions >= 50);
  assert.equal(status.data.find((c) => c.id === 'japan').subdivisions, 0);
  assert.equal(addWorkingDays(makeCalendar(region('australia', 'VIC').calendar), '2027-03-05', 1).date, '2027-03-09');
});
