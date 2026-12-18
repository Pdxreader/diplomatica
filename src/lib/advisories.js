// Travel advisories from eight governments (build time): latest level per issuer, the
// consensus level, the append-only history (data/advisories/history/) and change events.
// Feeds /travel-advisories/, /v1/advisories*.json and the MCP tools.
import fs from 'node:fs';
import path from 'node:path';
import { getEntity, getSources, getLicenses, currentValues, SITE } from './data.js';
import { ISSUERS, ISSUER, consensusOf, changesOf, alertsOf, isLevelAlert, LEVEL_TEXT } from './advisory-scale.js';

export { ISSUERS, ISSUER, LEVEL_TEXT, isLevelAlert };
const DIR = path.join(process.cwd(), 'data/advisories/history');

let cache;
export function advisoryPlaces() {
  if (cache) return cache;
  cache = [];
  if (!fs.existsSync(DIR)) return cache;
  for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
    const h = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    const entity = getEntity(h.entity_id);
    if (!entity) continue;
    const latest = new Map();
    for (const s of h.snapshots) latest.set(s.issuer, s);
    const levels = ISSUERS.map((i) => latest.get(i.id)).filter(Boolean);
    cache.push({ entity, snapshots: h.snapshots, latest, consensus: consensusOf(levels), changes: changesOf(entity.id, h.snapshots), alerts: alertsOf(entity.id, h.snapshots) });
  }
  return cache;
}
export const advisoryPlace = (id) => advisoryPlaces().find((p) => p.entity.id === id) ?? null;
export const advisoryChanges = () => advisoryPlaces().flatMap((p) => p.changes).sort((a, b) => b.date.localeCompare(a.date) || a.entity_id.localeCompare(b.entity_id));
// Every alert (level changes and reissued advice), newest first; see alertsOf.
export const advisoryAlerts = () => advisoryPlaces().flatMap((p) => p.alerts).sort((a, b) => b.date.localeCompare(a.date) || (isLevelAlert(b) - isLevelAlert(a)) || a.entity_id.localeCompare(b.entity_id) || a.issuer.localeCompare(b.issuer));
export const advisoriesAsOf = () => advisoryPlaces().flatMap((p) => p.snapshots.map((s) => s.retrieved_at)).sort().at(-1) ?? null;
export const historySince = () => advisoryPlaces().flatMap((p) => p.snapshots.map((s) => s.retrieved_at)).sort()[0] ?? null;
// Issuers that have data in this build (the Action fills a new issuer on its first run).
export const activeIssuers = () => ISSUERS.filter((i) => advisoryPlaces().some((p) => p.latest.has(i.id)));

export function issuerSource(iss) {
  const s = getSources().get(iss.source);
  const l = s && getLicenses().get(s.license_id);
  return { id: iss.id, government: iss.country, name: iss.name, scale: iss.scale, publisher: s?.publisher, dataset: s?.dataset, url: s?.url, license: l ? { id: l.id, name: l.name, url: l.url } : null, field: iss.field };
}

const snapApi = (s) => ({
  issuer: s.issuer, government: ISSUER[s.issuer].country, level: s.level_norm, level_label: LEVEL_TEXT[s.level_norm], native_level: s.level_native, native_text: s.level_text,
  regional: s.regional, issued_at: s.issued_at, retrieved_at: s.retrieved_at, url: s.url, source_id: s.source_id, license_id: s.license_id,
});

export function advisoryApiPlace(p, { history = true } = {}) {
  return {
    entity_id: p.entity.id, name: p.entity.name, iso2: p.entity.iso2 ?? null, iso3: p.entity.iso3 ?? null,
    consensus: p.consensus ? { level: p.consensus.median, level_label: LEVEL_TEXT[p.consensus.median], highest: p.consensus.highest, governments: p.consensus.count, agree: p.consensus.agree, text: p.consensus.text } : null,
    advisories: ISSUERS.map((i) => p.latest.get(i.id)).filter(Boolean).map(snapApi),
    ...(history ? { history: p.snapshots.map(snapApi), changes: p.changes, alerts: p.alerts } : {}),
    ...(history ? { alert_feeds: { rss: `${SITE}/v1/advisories/alerts/${p.entity.id}.xml`, json: `${SITE}/v1/advisories/alerts/${p.entity.id}.json`, page: `${SITE}/travel-advisories/alerts/#${p.entity.id}` } } : {}),
    url: `${SITE}/travel-advisories/#${p.entity.id}`,
    country_page: `${SITE}/country/${p.entity.id}/`,
  };
}

export const SCALE_NOTE = 'level is one 1-4 scale across governments: 1 normal precautions, 2 increased caution, 3 avoid non-essential travel (or reconsider travel), 4 do not travel. native_level and native_text are the government\'s own. Where a government gives levels to parts of a country, level is the highest for any part and regional is true. In the consensus median a regional level counts one step lower; consensus.highest is the strictest level for any part.';

// ---- World map of the median level (a drawn page image, /media/maps/world-travel-advisory-levels.svg) ----
import { worldMap } from './charts.js';
export const LEVEL_COLORS = { 1: '#6aa84f', 2: '#e3c03a', 3: '#e08a2e', 4: '#c0392b' };
export const ADVISORY_MAP_PATH = '/media/maps/world-travel-advisory-levels.svg';
const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const advisoryMapImage = () => ({ path: ADVISORY_MAP_PATH, width: 1000, height: worldMap().height + 60, name: 'Median travel advisory level by country', basedOn: `${SITE}/v1/advisories.json` });
export function advisoryMapSvg() {
  const m = worldMap(), H = m.height + 60;
  const level = new Map(advisoryPlaces().filter((p) => p.consensus).map((p) => [p.entity.id, p.consensus.median]));
  const groups = new Map();
  for (const [id, d] of Object.entries(m.paths)) { const c = LEVEL_COLORS[level.get(id)] ?? '#e3ded1'; groups.set(c, (groups.get(c) ?? '') + d); }
  const legend = [1, 2, 3, 4].map((n, i) => `<rect x="${12 + i * 230}" y="${m.height + 6}" width="14" height="14" rx="3" fill="${LEVEL_COLORS[n]}"/><text class="lg" x="${32 + i * 230}" y="${m.height + 18}">${n} ${escXml(LEVEL_TEXT[n])}</text>`).join('');
  const govs = activeIssuers().map((i) => i.country).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${H}" width="1000" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Median travel advisory level by country</title>
<desc id="d">${escXml(`Countries shaded by the median travel advisory level of ${govs}, on one 1-4 scale. Checked ${advisoriesAsOf()}.`)}</desc>
<style>.bg{fill:#f8f6f1}.c path{stroke:#f8f6f1;stroke-width:.5}.lg{font:400 13px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#33373d}.cr{font:400 11px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#6f747c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.c path{stroke:#121417}.lg{fill:#ecebe6}.cr{fill:#8e9399}}</style>
<rect class="bg" width="1000" height="${H}"/>
<g class="c">${[...groups].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</g>
${legend}
<text class="cr" x="12" y="${H - 8}">${escXml(`Median of ${activeIssuers().length} governments' advice, checked ${advisoriesAsOf()}. Grey: fewer than two governments.`)}</text>
<text class="cr" x="992" y="${H - 8}" text-anchor="end">Map: Diplomatica, Natural Earth. CC BY 4.0</text>
</svg>
`;
}

// ---- Map of where advice changed in the last 30 days (/media/maps/travel-advice-changes-last-30-days.svg) ----
export const ALERT_COLORS = { raised: '#c0392b', lowered: '#3f9a6b', other: '#3b7fc4', none: '#e3ded1' };
export const ALERT_MAP_PATH = '/media/maps/travel-advice-changes-last-30-days.svg';
// The newest alert kind per place in the 30 days up to the last check (raised beats lowered beats the rest).
export function recentAlertKinds(days = 30) {
  const end = advisoriesAsOf();
  if (!end) return new Map();
  const from = new Date(Date.parse(end) - days * 864e5).toISOString().slice(0, 10);
  const rank = { raised: 3, lowered: 2, other: 1 };
  const m = new Map();
  for (const a of advisoryAlerts()) {
    if (a.date < from) continue;
    const k = a.kind === 'raised' || a.kind === 'lowered' ? a.kind : 'other';
    if (!m.has(a.entity_id) || rank[k] > rank[m.get(a.entity_id)]) m.set(a.entity_id, k);
  }
  return m;
}
export const alertMapImage = () => ({ path: ALERT_MAP_PATH, width: 1000, height: worldMap().height + 60, name: 'Where travel advice changed in the last 30 days', basedOn: `${SITE}/v1/advisories/alerts.json` });
export function alertMapSvg() {
  const m = worldMap(), H = m.height + 60;
  const kinds = recentAlertKinds();
  const groups = new Map();
  for (const [id, d] of Object.entries(m.paths)) { const c = ALERT_COLORS[kinds.get(id) ?? 'none']; groups.set(c, (groups.get(c) ?? '') + d); }
  const labels = { raised: 'Raised', lowered: 'Lowered', other: 'Updated or regional change', none: 'No change' };
  const legend = Object.keys(labels).map((k, i) => `<rect x="${12 + i * 230}" y="${m.height + 6}" width="14" height="14" rx="3" fill="${ALERT_COLORS[k]}"/><text class="lg" x="${32 + i * 230}" y="${m.height + 18}">${escXml(labels[k])}</text>`).join('');
  const end = advisoriesAsOf();
  const govs = activeIssuers().map((i) => i.country).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${H}" width="1000" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Where travel advice changed in the last 30 days</title>
<desc id="d">${escXml(`Countries where the ${govs} governments raised, lowered or updated travel advice in the 30 days to ${end}: ${kinds.size} places.`)}</desc>
<style>.bg{fill:#f8f6f1}.c path{stroke:#f8f6f1;stroke-width:.5}.lg{font:400 13px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#33373d}.cr{font:400 11px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;fill:#6f747c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.c path{stroke:#121417}.lg{fill:#ecebe6}.cr{fill:#8e9399}}</style>
<rect class="bg" width="1000" height="${H}"/>
<g class="c">${[...groups].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</g>
${legend}
<text class="cr" x="12" y="${H - 8}">${escXml(`Advice: ${govs} governments, 30 days to ${end}.`)}</text>
<text class="cr" x="992" y="${H - 8}" text-anchor="end">Map: Diplomatica, Natural Earth. CC BY 4.0</text>
</svg>
`;
}
