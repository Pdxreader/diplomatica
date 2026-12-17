import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { timeStrings, TIME_LANGS, dur } from '../src/i18n/time.js';
import { parseZone, placeTime, cityTime, timePlaces, transitions, worldFacts, timeApi, offsetAt } from '../src/lib/world-time.js';
import { TIME_CITIES, TIME_TRANSLATED, TIME_TRANSLATED_RE, timeTranslated } from '../src/lib/time-paths.js';
import { isTranslatable } from '../src/i18n/locales.js';
import { getEntity } from '../src/lib/data.js';

test('every language has the same world clock strings as English', () => {
  const keys = Object.keys(timeStrings('en')).sort();
  assert.deepEqual(TIME_LANGS, ['en', 'es', 'zh', 'ja', 'ko', 'ar', 'fr', 'pt', 'de']);
  for (const l of TIME_LANGS) {
    assert.deepEqual(Object.keys(timeStrings(l)).sort(), keys, `${l} keys differ from en`);
    for (const k of keys) assert.equal(typeof timeStrings(l)[k], typeof timeStrings('en')[k], `${l}.${k}`);
  }
  assert.equal(dur('en', 330), '5 hours 30 minutes');
  assert.equal(dur('ja', 540), '9時間');
});

test('zone rows parse into IANA names and offsets', () => {
  assert.deepEqual(parseZone('America/New York (Eastern (most areas)): UTC−05:00, UTC−04:00 in summer'), { zone: 'America/New_York', comment: 'Eastern (most areas)', std: -300, summer: -240 });
  assert.deepEqual(parseZone('Asia/Kolkata: UTC+05:30'), { zone: 'Asia/Kolkata', comment: null, std: 330, summer: null });
  const us = placeTime('united-states');
  assert.equal(us.capZone, 'America/New_York');
  assert.ok(us.stds.length >= 6);
  assert.equal(placeTime('japan').cap.std, 540);
});

test('cited offsets agree with the runtime tz rules for every capital', () => {
  // The dataset's standard offset must be one of the offsets the runtime gives the zone this year.
  const y = new Date().getUTCFullYear();
  for (const p of timePlaces()) {
    const seen = new Set([0, 3, 6, 9].map((m) => offsetAt(p.capZone, new Date(Date.UTC(y, m, 15)))));
    assert.ok(seen.has(p.cap.std), `${p.id}: ${p.capZone} std ${p.cap.std} not in ${[...seen]}`);
  }
});

test('daylight saving dates from the data match the runtime transitions', () => {
  for (const id of ['united-states', 'united-kingdom', 'australia', 'chile']) {
    const p = placeTime(id);
    const tr = transitions(p.capZone, new Date(`${p.dst.obs.as_of}T00:00:00Z`));
    const fwd = tr.find((t) => t.to > t.from)?.date, back = tr.find((t) => t.to < t.from)?.date;
    assert.equal(fwd, p.dst.fwd, `${id} forward`);
    assert.equal(back, p.dst.back, `${id} back`);
  }
});

test('city pages sit in a zone their country lists, and slugs do not clash with countries', () => {
  for (const c of TIME_CITIES) {
    assert.ok(cityTime(c.slug).z, c.slug);
    assert.equal(getEntity(c.slug), undefined, `${c.slug} is also a country id`);
    for (const l of TIME_LANGS) assert.ok(c.names[l], `${c.slug} has no ${l} name`);
  }
});

test('translated time pages are the ones locales.js and the routes agree on', () => {
  const ids = new Set(timePlaces().map((p) => p.id));
  for (const id of TIME_TRANSLATED) assert.ok(ids.has(id), `${id} has no time page`);
  assert.ok(isTranslatable('/time/', null) && isTranslatable('/time/utc/', null) && isTranslatable('/time/meeting-planner/', null));
  assert.ok(isTranslatable('/time/japan/', null) && isTranslatable('/time/new-york/', null));
  assert.equal(isTranslatable('/time/tuvalu/', null), false);
  assert.equal(TIME_TRANSLATED_RE.test('/time/japan/extra/'), false);
  assert.ok(timeTranslated('sydney'));
});

test('hub facts and the API carry sources and every place', () => {
  const f = worldFacts();
  assert.ok(f.zones > 300 && f.stds.length > 30);
  assert.equal(f.most[0].id, 'russia');
  assert.ok(f.odd.some((p) => p.id === 'india') && f.odd.some((p) => p.id === 'nepal'));
  const api = timeApi('2026-12-17');
  assert.equal(api.places.length, timePlaces().length);
  assert.ok(api.sources.every((s) => s.name && s.license && s.url));
  assert.ok(api.cite.includes('diplomatica.io/time/'));
  const jp = api.places.find((p) => p.id === 'japan');
  assert.equal(jp.time_zones[0].utc_offset, 'UTC+9');
  assert.ok(jp.holidays.length > 10);
});

test('the build has the time pages, the API and the images', { skip: !fs.existsSync('dist/time/index.html') && 'no dist/ build' }, () => {
  for (const p of ['time/index.html', 'time/utc/index.html', 'time/meeting-planner/index.html', 'time/japan/index.html', 'time/new-york/index.html', 'es/time/japan/index.html', 'ar/time/meeting-planner/index.html', 'v1/time.json', 'media/maps/world-time-zones-map.svg', 'media/maps/meeting-planner-new-york-london-tokyo.svg']) {
    assert.ok(fs.existsSync(path.join('dist', p)), p);
  }
  assert.equal(fs.existsSync('dist/es/time/tuvalu/index.html'), false);
});

test('MCP get_local_time converts an instant for a country, a city, a zone and UTC', { skip: !fs.existsSync('dist/v1/time.json') && 'no dist/ build' }, async () => {
  const { handleRequest } = await import('../src/mcp/server.js');
  const loadJson = async (p) => JSON.parse(fs.readFileSync(path.join('dist', p), 'utf8'));
  const call = async (args) => {
    const res = await handleRequest(new Request('https://diplomatica.io/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_local_time', arguments: args } }) }), loadJson);
    return (await res.json()).result;
  };
  const at = '2027-01-20T15:00:00Z';
  const jp = (await call({ place: 'Japan', at })).structuredContent;
  assert.equal(jp.local_time, '2027-01-21T00:00:00+09:00');
  assert.equal(jp.zone, 'Asia/Tokyo');
  assert.ok(jp.cite && jp.sources.length === 2);
  const ny = (await call({ place: 'new-york', at: '2027-07-01T12:00:00Z' })).structuredContent;
  assert.equal(ny.local_time, '2027-07-01T08:00:00-04:00');
  assert.equal(ny.daylight_saving_now, true);
  const chi = (await call({ place: 'America/Chicago', at })).structuredContent;
  assert.equal(chi.utc_offset, 'UTC-06:00');
  const utc = (await call({ place: 'UTC', at })).structuredContent;
  assert.equal(utc.local_time, '2027-01-20T15:00:00+00:00');
  const xmas = (await call({ place: 'GB', at: '2026-12-25T12:00:00Z' })).structuredContent;
  assert.match(xmas.public_holiday, /Christmas/);
  assert.equal((await call({ place: 'Japan', at: 'soon' })).isError, true);
});
