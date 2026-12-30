// Change log and freshness figures, read at build time.
//
// data/changes/{entity}.json is written by scripts/build-changes.mjs from the git history
// of datasets/: each row is one value a country page showed that was replaced, with the
// previous and the new observation (period, source, license) and the date it changed.
import fs from 'node:fs';
import path from 'node:path';
import {
  getEntities, getEntity, getField, getFields, getSources, getLicenses, currentValues, formatNum, plainValue, isSecurityKey, SITE, CATEGORIES,
} from './data.js';

// Catalog order of fields, so changes on the same day read in page order (people, economy ...).
const fieldOrder = (() => { let m; return (k) => (m ??= new Map(getFields().map((f, i) => [f.key, i]))).get(k) ?? 1e6; })();
const byDateThenField = (a, b) => b.date.localeCompare(a.date) || fieldOrder(a.field_key) - fieldOrder(b.field_key);

const ROOT = process.cwd();
const DIR = path.join(ROOT, 'data/changes');
const once = (fn) => { let v; let done = false; return () => (done ? v : ((done = true), (v = fn()))); };

const getLedger = once(() => {
  const m = new Map();
  if (!fs.existsSync(DIR)) return m;
  for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json') && x !== 'meta.json')) {
    const id = f.slice(0, -5);
    if (!getEntity(id)) continue;
    // Only fields that are still public and still published.
    const rows = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).filter((c) => getField(c.field_key) && getField(c.field_key).tier !== 'premium');
    m.set(id, rows.sort(byDateThenField));
  }
  return m;
});

export const changesMeta = once(() => (fs.existsSync(path.join(DIR, 'meta.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'), 'utf8')) : {}));

// Every logged change for one place, newest first. `security` picks the military and
// conflict fields (security page) or the rest (main page); leave it out for all.
export function changesOf(entityId, { security } = {}) {
  const rows = getLedger().get(entityId) ?? [];
  return security == null ? rows : rows.filter((c) => isSecurityKey(c.field_key) === security);
}

// Every change on the site, newest first.
export const allChanges = once(() => [...getLedger().values()].flat()
  .sort((a, b) => byDateThenField(a, b) || a.entity_id.localeCompare(b.entity_id)));

// A short, varied list for site-wide tables: newest first, at most `perPlace` rows for one
// place and `perField` rows for one field on the same day, so one bulk refresh does not
// fill the table with a single indicator.
export function latestChanges(n, keep = () => true, { perPlace = 2, perField = 2 } = {}) {
  const places = new Map(), fields = new Map(), out = [];
  const bump = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const c of allChanges()) {
    if (out.length >= n) break;
    const fk = `${c.date}|${c.field_key}`;
    if (!keep(c) || (places.get(c.entity_id) ?? 0) >= perPlace || (fields.get(fk) ?? 0) >= perField) continue;
    bump(places, c.entity_id); bump(fields, fk);
    out.push(c);
  }
  return out;
}

// The date the change log starts (first comparison), for "since ..." notes.
export const changesSince = once(() => allChanges().reduce((m, c) => (!m || c.date < m ? c.date : m), null));

const firstText = (v) => {
  if (v == null) return '';
  if (typeof v !== 'object') return String(v);
  if (v.text) return v.text;
  if (Array.isArray(v.list)) return v.list.join(', ');
  if (Array.isArray(v.items) && v.items.length) return `${v.items[0].label}: ${firstText(v.items[0])}`;
  return '';
};
const clip = (s, n = 90) => {
  const t = String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};

// Short English display of the two sides of a change. When both sides are lists of
// labelled items (leaders), only the items that differ are shown.
export function changeValues(c) {
  const f = getField(c.field_key);
  const show = (r) => (r.value_num != null ? formatNum(r, f) : clip(firstText(r.value)));
  const a = c.prev.value?.items, b = c.next.value?.items;
  if (c.prev.value_num == null && c.next.value_num == null && Array.isArray(a) && Array.isArray(b)) {
    const before = new Map(a.map((i) => [i.label, firstText(i)]));
    const diff = b.filter((i) => before.get(i.label) !== firstText(i));
    const shared = b.some((i) => before.has(i.label));
    if (!shared) {
      // A different breakdown (capacity by fuel -> generation by fuel): show the first items of each.
      const head = (items) => clip(items.slice(0, 3).map((i) => `${i.label}: ${firstText(i)}`).join('; '), 110);
      return { prev: head(a), next: head(b) };
    }
    if (diff.length && diff.length < b.length) {
      return {
        prev: diff.map((i) => clip(`${i.label}: ${before.get(i.label) ?? '(none)'}`)).join('; '),
        next: diff.map((i) => clip(`${i.label}: ${firstText(i)}`)).join('; '),
      };
    }
  }
  return { prev: show(c.prev), next: show(c.next) };
}

// True when both sides are figures, so a translated page can format them.
export const isNumericChange = (c) => c.prev.value_num != null && c.next.value_num != null;

export const KIND_LABEL = { new_period: 'Newer figures', revised: 'Revised', source: 'Source changed' };

// A change row in the API shape: both sides keep their period, source and license.
export function changeForApi(c) {
  const e = getEntity(c.entity_id), f = getField(c.field_key);
  const side = (r) => {
    const s = getSources().get(r.source_id), l = getLicenses().get(r.license_id);
    return {
      value: plainValue(r.value), value_num: r.value_num ?? null, unit: r.unit ?? f?.unit ?? null, period: r.period ?? null,
      source: { id: r.source_id, name: s ? `${s.publisher}, ${s.dataset}` : r.source_id, ...(r.release ? { release: r.release } : {}), ...(r.url ? { release_url: r.url } : {}) },
      license: l ? { id: l.id, name: l.name, url: l.url } : { id: r.license_id },
    };
  };
  return {
    date: c.date, entity: c.entity_id, name: e?.name, field: c.field_key, label: f?.label ?? c.field_key, kind: c.kind,
    previous: side(c.prev), current: side(c.next),
    url: `${SITE}/country/${c.entity_id}/${isSecurityKey(c.field_key) ? 'security/' : ''}#${c.field_key}`,
  };
}

// ---- Freshness ----
const yearOf = (p) => { const m = String(p ?? '').match(/(\d{4})/g); return m ? +m[m.length - 1] : null; };

// One row per source: what it covers and how recent its figures are, counting only the
// values pages show (the current_value view).
export const sourceFreshness = once(() => {
  const sources = getSources(), licenses = getLicenses();
  const rows = new Map([...sources.values()].map((s) => [s.id, { source: s, license: licenses.get(s.license_id), places: new Set(), fields: new Set(), facts: 0, latest: null, retrieved: null, years: [] }]));
  for (const e of getEntities()) {
    for (const [k, o] of currentValues(e.id)) {
      const r = rows.get(o.source_id);
      if (!r) continue;
      r.places.add(e.id); r.fields.add(k); r.facts += 1;
      const y = yearOf(o.period);
      if (y) r.years.push(y);
      const p = String(o.period ?? '');
      if (p && (!r.latest || p.slice(-10) > r.latest.slice(-10))) r.latest = p;
      if (o.retrieved_at && (!r.retrieved || o.retrieved_at > r.retrieved)) r.retrieved = o.retrieved_at;
    }
  }
  const changed = new Map();
  for (const c of allChanges()) if (!changed.has(c.next.source_id)) changed.set(c.next.source_id, c.date);
  return [...rows.values()]
    .map((r) => ({
      ...r,
      places: r.places.size, fields: r.fields.size,
      medianYear: r.years.length ? r.years.sort((a, b) => a - b)[Math.floor(r.years.length / 2)] : null,
      checked: [r.source.last_checked, r.retrieved].filter(Boolean).sort().pop() ?? null,
      lastChange: changed.get(r.source.id) ?? null,
    }))
    .sort((a, b) => b.facts - a.facts || a.source.publisher.localeCompare(b.source.publisher));
});

// Sources that supply no country page fact: exchange rates and coin prices for the currency
// and crypto pages. This is the gap between the count on /sources/ and the one on /freshness/.
export const nonCountrySources = once(() => sourceFreshness().filter((r) => !r.facts).map((r) => r.source));

// Site-wide totals for the freshness page.
export const freshnessTotals = once(() => {
  const FACTBOOK = 'cia-factbook-final';
  let facts = 0, fresh = 0;
  const byYear = new Map();
  const cats = new Map(CATEGORIES.map((c) => [c.id, { cat: c, fields: new Set(), places: new Set(), facts: 0, fresh: 0 }]));
  for (const e of getEntities()) {
    for (const [k, o] of currentValues(e.id)) {
      facts += 1;
      const isFresh = o.source_id !== FACTBOOK;
      if (isFresh) fresh += 1;
      const y = yearOf(o.period);
      const bucket = y == null ? 'none' : y >= 2026 ? '2026' : y === 2025 ? '2025' : y === 2024 ? '2024' : y >= 2020 ? '2020-2023' : 'older';
      byYear.set(bucket, (byYear.get(bucket) ?? 0) + 1);
      const c = cats.get(getField(k)?.category);
      if (c) { c.fields.add(k); c.places.add(e.id); c.facts += 1; if (isFresh) c.fresh += 1; }
    }
  }
  const sf = sourceFreshness().filter((r) => r.facts);
  const lastChecked = sf.map((r) => r.checked).filter(Boolean).sort().pop() ?? null;
  const today = new Date().toISOString().slice(0, 10);
  const daysAgo = (d) => (Date.parse(today) - Date.parse(d)) / 864e5;
  const recent = allChanges().filter((c) => daysAgo(c.date) <= 30);
  return {
    facts, fresh, places: getEntities().length, sources: sf.length, lastChecked,
    byYear: ['2026', '2025', '2024', '2020-2023', 'older', 'none'].map((k) => ({ key: k, n: byYear.get(k) ?? 0 })),
    categories: [...cats.values()].filter((c) => c.facts).map((c) => ({ id: c.cat.id, title: c.cat.title, fields: c.fields.size, places: c.places.size, facts: c.facts, fresh: c.fresh })),
    changes: allChanges().length, changes30: recent.length, changedPlaces30: new Set(recent.map((c) => c.entity_id)).size,
    latestChange: allChanges()[0]?.date ?? null, since: changesSince(),
  };
});

// Short license label for tables ("CC BY 4.0", "Public domain").
export function licenseShort(id) {
  const l = getLicenses().get(id);
  if (!id) return '';
  if (id.startsWith('public-domain')) return 'Public domain';
  if (id.startsWith('cc0')) return 'CC0';
  const m = id.match(/^cc-(by(?:-sa)?)-(\d\.\d)(-igo)?$/);
  if (m) return `CC ${m[1].toUpperCase().replace('-', '-')} ${m[2]}${m[3] ? ' IGO' : ''}`.replace('BY-SA', 'BY-SA');
  if (id === 'ogl-uk-3.0') return 'OGL v3.0';
  if (id === 'wdi-third-party') return 'third-party terms';
  if (id === 'facts-cited') return 'Facts, cited';
  return l?.name ?? id;
}

// ---- Site-wide "last updated" stamp and update log ----
// The date the site's data last changed or was last checked (whichever is later), with
// the 30-day counts. Shown in every page footer, on the home page and in /llms.txt, so a
// reader can see at a glance that the data is maintained.
export const siteUpdated = once(() => {
  const t = freshnessTotals();
  const date = [t.latestChange, t.lastChecked].filter(Boolean).sort().pop() ?? null;
  return { date, latestChange: t.latestChange, lastChecked: t.lastChecked, changes30: t.changes30, places30: t.changedPlaces30, changes: t.changes, since: t.since };
});

// One row per day with logged changes, newest first, over the last `days` days before the
// latest change: how many values changed, in how many places and fields, and from which sources.
export function updateLog(days = 30) {
  const end = allChanges()[0]?.date;
  if (!end) return [];
  const from = new Date(Date.parse(end) - days * 864e5).toISOString().slice(0, 10);
  const m = new Map();
  for (const c of allChanges()) {
    if (c.date <= from) break;
    let d = m.get(c.date);
    if (!d) m.set(c.date, (d = { date: c.date, n: 0, places: new Set(), fields: new Set(), sources: new Map(), first: c }));
    d.n += 1; d.places.add(c.entity_id); d.fields.add(c.field_key);
    d.sources.set(c.next.source_id, (d.sources.get(c.next.source_id) ?? 0) + 1);
  }
  const sources = getSources();
  return [...m.values()].map((d) => ({
    date: d.date, changes: d.n, places: d.places.size, fields: d.fields.size,
    // Sources by how many of the day's changes they brought, most first.
    sources: [...d.sources].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n, name: sources.get(id)?.short_name ?? sources.get(id)?.publisher ?? id })),
  }));
}

// Places with at least one logged change in the last `days` days before the latest change,
// with their number of changes (for the freshness map).
export function recentlyChangedPlaces(days = 30) {
  const end = allChanges()[0]?.date;
  const m = new Map();
  if (!end) return m;
  const from = new Date(Date.parse(end) - days * 864e5).toISOString().slice(0, 10);
  for (const c of allChanges()) {
    if (c.date <= from) break;
    m.set(c.entity_id, (m.get(c.entity_id) ?? 0) + 1);
  }
  return m;
}

// ---- Map of recent changes (/media/maps/country-data-changes-last-30-days.svg) ----
// Each place shaded by how many of its values changed in the 30 days before the latest
// change. Diplomatica's own work (CC BY 4.0) on Natural Earth boundaries (public domain).
export const CHANGES_MAP_PATH = '/media/maps/country-data-changes-last-30-days.svg';
const CHANGE_BINS = [[1, 4, '#bfe0cf'], [5, 19, '#7cc0a0'], [20, 34, '#3f9a6b'], [35, Infinity, '#1f5f41']];
const NO_CHANGE = '#e3ded1';
const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let worldMapCache;
const worldMapData = () => (worldMapCache ??= JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-map.json'), 'utf8')));
export const changesMapImage = () => ({
  path: CHANGES_MAP_PATH, width: 1000, height: worldMapData().height + 60,
  name: 'Where country data changed on Diplomatica in the last 30 days', basedOn: `${SITE}/v1/changes.json`,
});
export function changesMapSvg() {
  const m = worldMapData(), H = m.height + 60;
  const counts = recentlyChangedPlaces(30);
  const end = allChanges()[0]?.date ?? '';
  const groups = new Map();
  for (const [id, d] of Object.entries(m.paths)) {
    const n = counts.get(id) ?? 0;
    const c = n ? CHANGE_BINS.find(([a, b]) => n >= a && n <= b)[2] : NO_CHANGE;
    groups.set(c, (groups.get(c) ?? '') + d);
  }
  const labels = [['No change', NO_CHANGE], ...CHANGE_BINS.map(([a, b, c]) => [b === Infinity ? `${a} or more changes` : a === b ? `${a} change` : `${a} to ${b} changes`, c])];
  const legend = labels.map(([t, c], i) => `<rect x="${12 + i * 190}" y="${m.height + 6}" width="14" height="14" rx="3" fill="${c}"/><text class="lg" x="${32 + i * 190}" y="${m.height + 18}">${escXml(t)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${H}" width="1000" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Where country data changed on Diplomatica in the last 30 days</title>
<desc id="d">${escXml(`Places whose figures on Diplomatica country pages changed in the 30 days to ${end}, shaded by the number of values that changed: ${counts.size} places.`)}</desc>
<style>.bg{fill:#f8f6f1}.c path{stroke:#f8f6f1;stroke-width:.5}.lg{font:400 13px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#33373d}.cr{font:400 11px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#6f747c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.c path{stroke:#121417}.lg{fill:#ecebe6}.cr{fill:#8e9399}}</style>
<rect class="bg" width="1000" height="${H}"/>
<g class="c">${[...groups].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</g>
${legend}
<text class="cr" x="12" y="${H - 8}">${escXml(`Values changed on country pages, 30 days to ${end}. Source: Diplomatica change log (/freshness/).`)}</text>
<text class="cr" x="992" y="${H - 8}" text-anchor="end">Map: Diplomatica, Natural Earth. CC BY 4.0</text>
</svg>
`;
}
