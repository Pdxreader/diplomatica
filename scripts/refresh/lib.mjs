// Shared helpers for the refresh scripts in scripts/refresh/.
// Each script fetches one open source, maps it to observation rows (data scope
// spec, Part 4) and writes datasets/<source-id>/observations/<entity>.json.
// A row whose value has not changed keeps its old retrieved_at (and any other
// fields named in `preserve`), so a monthly run only shows up in git when a
// number moved or the publisher put out a new release.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const TODAY = process.env.RETRIEVED_AT || new Date().toISOString().slice(0, 10);

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export const entities = readJson(path.join(ROOT, 'data/entities.json'));

// ISO alpha-3 -> entity id. Codes shared by two entities (PSE: West Bank and
// Gaza Strip) are left out, because a combined figure belongs to neither page.
export const entityByIso3 = (() => {
  const count = new Map();
  for (const e of entities) if (e.iso3) count.set(e.iso3, (count.get(e.iso3) ?? 0) + 1);
  return new Map(entities.filter((e) => e.iso3 && count.get(e.iso3) === 1).map((e) => [e.iso3, e.id]));
})();

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (iso) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export async function getJson(url, { tries = 4, headers = {} } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)', accept: 'application/json', ...headers } });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
      return await res.json();
    } catch (err) {
      last = err;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
    }
  }
  throw last;
}

const sameValue = (a, b) => JSON.stringify(a.value) === JSON.stringify(b.value) && a.value_num === b.value_num;
const rowKey = (r) => `${r.field_key}|${r.period}`;

// Writes one file per entity. Rows for an entity replace that entity's old file,
// except that unchanged values keep their first retrieved_at/as_of.
// keyOf decides which old row a new one replaces: field and period by default;
// snapshot fields (leaders) pass r => r.field_key so an unchanged value keeps its first date.
export function writeObservations(sourceId, rowsByEntity, { keyOf = rowKey, preserve = ['retrieved_at'] } = {}) {
  const dir = path.join(ROOT, 'datasets', sourceId, 'observations');
  fs.mkdirSync(dir, { recursive: true });
  let changed = 0, total = 0;
  const keep = new Set();
  for (const [entityId, rows] of rowsByEntity) {
    if (!rows.length) continue;
    const file = path.join(dir, `${entityId}.json`);
    keep.add(`${entityId}.json`);
    const old = fs.existsSync(file) ? new Map(readJson(file).map((r) => [keyOf(r), r])) : new Map();
    const out = rows
      .map((r) => {
        const prev = old.get(keyOf(r));
        if (prev && sameValue(prev, r)) return { ...r, ...Object.fromEntries(preserve.filter((k) => k in prev).map((k) => [k, prev[k]])) };
        changed++;
        return r;
      })
      .sort((a, b) => a.field_key.localeCompare(b.field_key) || String(b.period).localeCompare(String(a.period)));
    total += out.length;
    fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  }
  // An entity the source no longer covers loses its file.
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json') && !keep.has(f)) fs.rmSync(path.join(dir, f));
  return { changed, total, entities: keep.size };
}

export function writeJson(rel, data) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}

// Fresh values that disagree with the CIA World Factbook for the same period.
// The data scope spec (Part 3): when a fresh value and the Factbook value for the
// same field and period differ by more than 25%, flag the pair for review and add
// a definition note. The fresh value still shows meanwhile, and the Factbook row
// is kept as history (it lives in its own dataset and is never touched here).
export const DISAGREE = 0.25;
// For percentages and rates (growth, inflation, unemployment ...), a relative test
// flags tiny moves near zero, so these use an absolute gap in percentage points.
export const DISAGREE_POINTS = 2;
const isPercent = (unit) => /^percent/.test(unit ?? '');
// Fields where the Factbook used a different measure: never flagged; the
// definition note sits on every row instead (see the indicator's note).
export const NOT_COMPARABLE = new Set(['economy.debt_external']);

// Why the two usually differ, where we know. Anything else gets the general note.
export const DEFINITION_NOTES = {
  'economy.gdp_ppp': 'The CIA World Factbook and the World Bank price GDP at purchasing power parity against different benchmark years and revisions, so their figures for the same year can differ.',
  'economy.gdp_per_capita_ppp': 'The CIA World Factbook and the World Bank price GDP at purchasing power parity against different benchmark years and revisions, so their figures for the same year can differ.',
  'economy.public_debt': 'The World Bank series counts central government debt only; the CIA World Factbook figure often covered general government debt, which is larger.',
  'economy.poverty_rate': 'National poverty lines are revised from time to time, and the two sources may use different survey years or lines.',
  'people.literacy': 'Literacy figures come from censuses and surveys with different years and definitions of literacy.',
  'people.net_migration_rate': 'Migration is estimated as a residual, so revisions are large.',
};
const GENERAL_NOTE = 'This differs by more than 25% from the CIA World Factbook figure for the same period, usually because the two sources define, measure or revise it differently. It is under review; the fresh figure is shown meanwhile.';

const factbookCache = new Map();
function factbookRows(entityId) {
  if (!factbookCache.has(entityId)) {
    const f = path.join(ROOT, 'datasets/cia-factbook/observations', `${entityId}.json`);
    const m = new Map();
    if (fs.existsSync(f)) for (const r of readJson(f)) if (typeof r.value_num === 'number') m.set(`${r.field_key}|${r.period}`, r);
    factbookCache.set(entityId, m);
  }
  return factbookCache.get(entityId);
}

// Marks rows in place (note + review flag) and returns the list of flagged pairs.
export function flagDisagreements(rowsByEntity, { threshold = DISAGREE, points = DISAGREE_POINTS, lookup = factbookRows } = {}) {
  const flagged = [];
  for (const [entityId, rows] of rowsByEntity) {
    const fb = lookup(entityId);
    for (const r of rows) {
      if (typeof r.value_num !== 'number') continue;
      if (NOT_COMPARABLE.has(r.field_key)) continue;
      const old = fb.get(`${r.field_key}|${r.period}`);
      if (!old) continue;
      const pct = isPercent(r.unit);
      const gap = Math.abs(r.value_num - old.value_num);
      if (pct ? !(gap > points) : old.value_num === 0 || !(gap / Math.abs(old.value_num) > threshold)) continue;
      const diff = old.value_num === 0 ? null : gap / Math.abs(old.value_num);
      const how = pct ? `${Math.round(gap * 10) / 10} percentage points` : `${Math.round(diff * 100)}%`;
      const why = DEFINITION_NOTES[r.field_key];
      r.note = [r.note, `Differs by ${how} from the CIA World Factbook figure for ${r.period} (${old.value_num.toLocaleString('en-US')}).`, why ? `${why} Under review; the fresh figure is shown meanwhile.` : GENERAL_NOTE].filter(Boolean).join(' ');
      r.review = 'factbook-disagreement';
      flagged.push({ entity_id: entityId, field_key: r.field_key, period: r.period, fresh: r.value_num, factbook: old.value_num, diff_pct: diff == null ? null : Math.round(diff * 1000) / 10, diff_points: pct ? Math.round(gap * 100) / 100 : null, source_id: r.source_id, definition_note: why ?? null });
    }
  }
  return flagged.sort((a, b) => a.field_key.localeCompare(b.field_key) || (b.diff_pct ?? 0) - (a.diff_pct ?? 0));
}

// Writes datasets/<source>/review.json: the pairs a person should look at.
export function writeReview(sourceId, flagged) {
  writeJson(`datasets/${sourceId}/review.json`, {
    about: 'Fresh values that differ from the CIA World Factbook value for the same field and period: by more than 2 percentage points for percentages and rates, by more than 25% for levels. External debt is not compared (different measure). The fresh value is shown on the site; check the definition and either add a field note or report the source. Rewritten on every refresh.',
    generated: TODAY,
    count: flagged.length,
    pairs: flagged,
  });
}
