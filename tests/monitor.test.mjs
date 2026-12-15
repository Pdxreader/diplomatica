// World Monitor: text has the same shape in every language, every event is built from cited
// changes, security events stay off the main monitor, and feeds are well formed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monitorStrings, MONITOR_LANGS, describeEvent } from '../src/i18n/monitor.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { getSources, getLicenses, isSecurityKey } from '../src/lib/data.js';
import { monitorEvents, sectionEvents, eventForApi, EVENT_TYPES } from '../src/lib/monitor.js';
import { rssFeed, jsonFeed } from '../src/lib/monitor-feeds.js';

const shape = (v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);

test('monitor text exists in English and every translated language, with the same keys', () => {
  assert.deepEqual([...MONITOR_LANGS].sort(), ['en', ...translatedLangs()].sort());
  const en = shape(monitorStrings('en'));
  for (const l of translatedLangs()) {
    assert.deepEqual(shape(monitorStrings(l)), en, `monitor strings for ${l} differ from English`);
    assert.notEqual(monitorStrings(l).title, monitorStrings('en').title, `${l} is not translated`);
    for (const g of monitorStrings(l).get) if (/href="\/(?!v1\/)/.test(g)) assert.match(g, new RegExp(`href="/${l}/`), `${l} "get" links should point at the ${l} pages`);
  }
});

test('events are cited, typed and in the right section', () => {
  const sources = getSources(), licenses = getLicenses();
  const ev = monitorEvents();
  assert.ok(ev.length > 0);
  const ids = new Set();
  for (const e of ev) {
    assert.ok(EVENT_TYPES.includes(e.type), e.type);
    assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!ids.has(e.id), `duplicate event id ${e.id}`);
    ids.add(e.id);
    assert.ok(sources.has(e.source_id), `${e.id}: unknown source ${e.source_id}`);
    for (const l of e.licenses) assert.ok(licenses.has(l), `${e.id}: unknown license ${l}`);
    for (const c of e.changes) assert.equal(isSecurityKey(c.field_key), e.section === 'security', `${e.id}: ${c.field_key} in the wrong section`);
    if (e.type === 'sanctions') assert.equal(e.section, 'security');
  }
  // Newest first.
  assert.deepEqual(ev.map((e) => e.date), [...ev.map((e) => e.date)].sort().reverse());
  assert.ok(sectionEvents('main').every((e) => e.section === 'main'));
});

test('every event can be described in every language and has an API record', () => {
  for (const lang of MONITOR_LANGS) {
    for (const e of sectionEvents('main')) {
      const d = describeEvent(lang, e);
      assert.ok(d.title && d.summary && d.href.startsWith('/'), `${lang} ${e.id}: empty text`);
      assert.ok(!/undefined|NaN|\[object/.test(d.title + d.summary), `${lang} ${e.id}: ${d.title} / ${d.summary}`);
      for (const r of d.rows) assert.ok(r.before.note && r.now.note, `${lang} ${e.id}: a row has no source note`);
    }
  }
  const api = eventForApi(monitorEvents()[0], describeEvent('en', monitorEvents()[0]));
  assert.ok(api.cite && api.url.startsWith('https://diplomatica.io/') && api.licenses.length);
  for (const c of api.changes) assert.ok(c.previous.source.id && c.current.license.id && c.current.period !== undefined);
});

test('feeds are well formed', async () => {
  for (const lang of MONITOR_LANGS) {
    const xml = await rssFeed(lang).text();
    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<rss version="2.0"/);
    assert.equal((xml.match(/<item>/g) ?? []).length, (xml.match(/<\/item>/g) ?? []).length);
    assert.ok(!/<description>[^<]*<(?!\/description)/.test(xml), 'description HTML must be escaped');
    const feed = JSON.parse(await jsonFeed(lang).text());
    assert.equal(feed.version, 'https://jsonfeed.org/version/1.1');
    assert.ok(feed.items.every((i) => i.id && i.url && i.title && i.date_published));
  }
  const sec = JSON.parse(await jsonFeed('en', 'security').text());
  assert.ok(sec.items.every((i) => i._diplomatica.section === 'security'));
});
