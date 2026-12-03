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
