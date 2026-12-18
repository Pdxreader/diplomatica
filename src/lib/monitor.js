// World Monitor: the change log (data/changes, see src/lib/changes.js) turned into a feed
// of events people follow: a new head of state or government, a travel advisory raised or
// lowered, a change to sanctions, and each data refresh (one event per source and day,
// such as "World Bank: 1,200 figures updated in 210 places").
//
// Events keep every underlying change, so each one still carries both values with their
// periods, sources and licenses. Text for pages and feeds is in src/i18n/monitor.js.
// Sanctions, military and conflict events belong to the security section
// (section: 'security') and are kept off the main World Monitor page, like the rest of
// the security section.
import fs from 'node:fs';
import path from 'node:path';
import { getEntities, getEntity, getField, getSources, getLicenses, currentValues, isSecurityKey, SITE } from './data.js';
import { allChanges, changeForApi } from './changes.js';
import { sanctionsPages } from './sanctions.js';

export const MONITOR_PATH = '/world-monitor/';
export const SECURITY_MONITOR_PATH = '/security/monitor/';
export const EVENT_TYPES = ['leader', 'advisory', 'sanctions', 'source', 'update'];

const LEADER_KEY = 'government.leaders';
const ADVISORY_KEYS = new Set(['travel.us_advisory_level', 'travel.uk_fcdo_advice', 'travel.ca_advisory_level', 'travel.jp_danger_level', 'travel.nl_travel_colour', 'travel.nz_advice_level', 'travel.ie_security_status', 'travel.fr_vigilance_colour', 'travel.tw_warning_level']);
const once = (fn) => { let v; let done = false; return () => (done ? v : ((done = true), (v = fn()))); };

// Bigger places first when a data update picks examples.
const population = (id) => currentValues(id).get('people.population')?.value_num ?? 0;
const typeOrder = (t) => EVENT_TYPES.indexOf(t);

function typeOf(c) {
  if (c.field_key === LEADER_KEY) return 'leader';
  if (ADVISORY_KEYS.has(c.field_key)) return 'advisory';
  if (getField(c.field_key)?.category === 'sanctions') return 'sanctions';
  return 'update';
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// What each source covers on country pages now: places, fields and facts.
export const sourceCoverage = once(() => {
  const m = new Map();
  for (const e of getEntities()) {
    for (const [k, o] of currentValues(e.id)) {
      if (!m.has(o.source_id)) m.set(o.source_id, { places: new Set(), fields: new Set(), facts: 0 });
      const c = m.get(o.source_id);
      c.places.add(e.id); c.fields.add(k); c.facts += 1;
    }
  }
  return m;
});

// New sources (data/monitor/new-sources.json, from scripts/build-monitor-sources.mjs): one
// event per day and section. Sources with no facts on country pages (exchange rates) are left out.
const newSourceGroups = () => {
  const file = path.join(process.cwd(), 'data/monitor/new-sources.json');
  const rows = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).data : [];
  const groups = new Map();
  for (const r of rows) {
    const cov = sourceCoverage().get(r.source_id);
    if (!cov?.facts || !getSources().has(r.source_id)) continue;
    const section = [...cov.fields].every(isSecurityKey) ? 'security' : 'main';
    const key = `${r.date}|${section}`;
    if (!groups.has(key)) groups.set(key, { id: slug(`${r.date}-${section === 'security' ? 'security-' : ''}new-sources`), date: r.date, type: 'source', section, entity_id: null, source_id: r.source_id, sources: [], changes: [] });
    groups.get(key).sources.push(r.source_id);
  }
  // Biggest source first; it names the event.
  for (const g of groups.values()) {
    g.sources.sort((a, b) => sourceCoverage().get(b).facts - sourceCoverage().get(a).facts);
    g.source_id = g.sources[0];
  }
  return [...groups.values()];
};

// Every event, newest first. Leader, advisory and sanctions changes are one event per
// place (and per advisory source); everything else is grouped by day, source and section.
export const monitorEvents = once(() => {
  const groups = new Map();
  for (const c of allChanges()) {
    const type = typeOf(c);
    const section = isSecurityKey(c.field_key) ? 'security' : 'main';
    const key = type === 'update'
      ? `${c.date}|update|${section}|${c.next.source_id}`
      : `${c.date}|${type}|${c.entity_id}|${type === 'advisory' ? c.field_key : ''}`;
    if (!groups.has(key)) {
      groups.set(key, {
        id: slug(type === 'update' ? `${c.date}-${section === 'security' ? 'security-' : ''}update-${c.next.source_id}` : `${c.date}-${type}-${c.entity_id}${type === 'advisory' ? `-${c.next.source_id}` : ''}`),
        date: c.date, type, section,
        entity_id: type === 'update' ? null : c.entity_id,
        source_id: c.next.source_id,
        changes: [],
      });
    }
    groups.get(key).changes.push(c);
  }
  const events = [...groups.values(), ...newSourceGroups()].map((ev) => {
    const places = [...new Set(ev.changes.map((c) => c.entity_id))];
    const fieldCount = new Map();
    for (const c of ev.changes) fieldCount.set(c.field_key, (fieldCount.get(c.field_key) ?? 0) + 1);
    const fields = [...fieldCount].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([key, n]) => ({ key, n }));
    // Examples: the most populous places, one change each, in the order of the most updated fields.
    const rank = new Map(fields.map((f, i) => [f.key, i]));
    const examples = [];
    const seen = new Set();
    for (const c of [...ev.changes].sort((a, b) => population(b.entity_id) - population(a.entity_id) || rank.get(a.field_key) - rank.get(b.field_key))) {
      if (seen.has(c.entity_id)) continue;
      seen.add(c.entity_id);
      examples.push(c);
      if (examples.length >= 3) break;
    }
    const licenses = [...new Set(ev.changes.map((c) => c.next.license_id))];
    // Direction of an advisory change: 1 raised, -1 lowered, 0 reworded.
    const c0 = ev.changes[0];
    const direction = ev.type === 'advisory' && c0.prev.value_num != null && c0.next.value_num != null ? Math.sign(c0.next.value_num - c0.prev.value_num) : 0;
    const size = ev.type === 'update' ? ev.changes.length : 1e6;
    if (ev.type === 'source') {
      const all = ev.sources.map((id) => sourceCoverage().get(id));
      return { ...ev, places: [...new Set(all.flatMap((c) => [...c.places]))], fields: [], examples: [], licenses: [...new Set(ev.sources.map((id) => getSources().get(id)?.license_id).filter(Boolean))], count: all.reduce((n, c) => n + c.facts, 0), direction: 0, size };
    }
    return { ...ev, places, fields, examples, licenses, count: ev.changes.length, direction, size };
  });
  return events.sort((a, b) => b.date.localeCompare(a.date) || typeOrder(a.type) - typeOrder(b.type) || b.size - a.size || a.id.localeCompare(b.id));
});

// Events for one section ('main' for the World Monitor, 'security' for the Security Monitor).
export const sectionEvents = (section) => monitorEvents().filter((e) => e.section === section);

const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

// Counts for tiles and quick answers.
export function monitorTotals(section, today = new Date().toISOString().slice(0, 10)) {
  const ev = sectionEvents(section);
  const recent = ev.filter((e) => daysBetween(e.date, today) <= 30);
  const n = (type, list = ev) => list.filter((e) => e.type === type).length;
  return {
    events: ev.length, events30: recent.length,
    leaders: n('leader'), advisories: n('advisory'), sanctions: n('sanctions'),
    figures: ev.filter((e) => e.type === 'update').reduce((s, e) => s + e.count, 0),
    latest: ev[0]?.date ?? null,
    since: ev.length ? ev[ev.length - 1].date : null,
  };
}

let sanctionIds;
const sanctionsPageIds = () => (sanctionIds ??= new Set(sanctionsPages().map((p) => p.entity.id)));

// The page an event points to: the fact on the country page, the sanctions page, or the
// source's row on the freshness page for a data update.
export function eventPath(ev, lang = 'en') {
  const L = (p) => (lang === 'en' ? p : `/${lang}${p}`);
  if (ev.type === 'source') return ev.section === 'security' ? `/sources/#${ev.source_id}` : L(`/freshness/#src-${ev.source_id}`);
  if (ev.type === 'update') return ev.section === 'security' ? '/sources/#' + ev.source_id : L(`/freshness/#src-${ev.source_id}`);
  // A place that is no longer on any list has no sanctions page: link the hub instead.
  if (ev.type === 'sanctions') return sanctionsPageIds().has(ev.entity_id) ? `/sanctions/${ev.entity_id}/` : '/sanctions/';
  return L(`/country/${ev.entity_id}/`) + (lang === 'en' ? `#${ev.changes[0].field_key}` : '');
}

// An event in the API shape: what happened, where, and every change behind it with both
// values, periods, sources and licenses. Large data updates list their first 25 changes;
// the rest are in /v1/changes.json and each country's /v1/entities/{id}.json.
const MAX_API_CHANGES = 25;
export function eventForApi(ev, text) {
  const s = getSources().get(ev.source_id);
  const licenses = getLicenses();
  return {
    id: ev.id, date: ev.date, type: ev.type, section: ev.section,
    title: text.title, summary: text.summary,
    entity: ev.entity_id ? { id: ev.entity_id, name: getEntity(ev.entity_id)?.name } : null,
    places: ev.places.length,
    source: { id: ev.source_id, name: s ? `${s.publisher}, ${s.dataset}` : ev.source_id },
    licenses: ev.licenses.map((id) => { const l = licenses.get(id); return l ? { id, name: l.name, url: l.url } : { id }; }),
    fields: ev.fields.map((f) => ({ field: f.key, label: getField(f.key)?.label ?? f.key, changes: f.n })),
    url: `${SITE}${eventPath(ev)}`,
    page: `${SITE}${ev.section === 'security' ? SECURITY_MONITOR_PATH : MONITOR_PATH}#${ev.id}`,
    changes_total: ev.count,
    changes: ev.changes.slice(0, MAX_API_CHANGES).map(changeForApi),
    cite: `${text.title}. Diplomatica World Monitor, ${ev.date}. ${SITE}${ev.section === 'security' ? SECURITY_MONITOR_PATH : MONITOR_PATH}`,
  };
}
