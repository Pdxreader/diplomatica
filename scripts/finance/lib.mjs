// Shared helpers for the finance refresh scripts (currencies and crypto).
//
// Finance facts are about assets (a currency, a coin), not places, so they use the
// same observation columns as datasets/*/observations (field_key, value, period,
// as_of, source_id, license_id, method, retrieved_at) with `asset_id` in place of
// `entity_id`, and live in datasets/<source-id>/assets.json. Price history lives
// next to it in a compact column file, history.json:
//   { "base": "EUR", "dates": ["2026-12-09", ...], "rates": { "USD": [1.05, ...] } }
// The country loader in src/lib/data.js never reads these files; src/lib/finance.js does.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, TODAY, getJson, writeJson } from '../refresh/lib.mjs';

export { ROOT, TODAY, getJson, writeJson };
export const NOW = process.env.RETRIEVED_AT_TIME || new Date().toISOString().slice(0, 16) + 'Z';

export const readJsonIf = (rel, fallback) => {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback;
};

export async function getText(url, { tries = 4, headers = {} } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)', ...headers } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
      return await res.text();
    } catch (err) {
      last = err;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
    }
  }
  throw last;
}

// Merges new dated values into a column history file. Later values for a date win.
// `fresh` is { CODE: { 'YYYY-MM-DD': value } }. Dates before `from` are dropped.
export function mergeHistory(old, fresh, { from } = {}) {
  const byCode = new Map();
  if (old?.dates) {
    for (const [code, vals] of Object.entries(old.rates)) {
      const m = new Map();
      old.dates.forEach((d, i) => { if (vals[i] != null) m.set(d, vals[i]); });
      byCode.set(code, m);
    }
  }
  for (const [code, vals] of Object.entries(fresh)) {
    if (!byCode.has(code)) byCode.set(code, new Map());
    for (const [d, v] of Object.entries(vals)) if (v != null && Number.isFinite(v)) byCode.get(code).set(d, v);
  }
  const dates = [...new Set([...byCode.values()].flatMap((m) => [...m.keys()]))].filter((d) => !from || d >= from).sort();
  const codes = [...byCode.keys()].sort();
  return { dates, rates: Object.fromEntries(codes.map((c) => [c, dates.map((d) => byCode.get(c).get(d) ?? null)])) };
}

// Latest value and its date for each code in a history file.
export function latestOf(hist) {
  const out = {};
  for (const [code, vals] of Object.entries(hist.rates)) {
    for (let i = vals.length - 1; i >= 0; i--) if (vals[i] != null) { out[code] = { date: hist.dates[i], value: vals[i] }; break; }
  }
  return out;
}

// Rounds to a number of significant digits (rates span 0.00002 to 300,000).
export const sig = (n, d = 6) => (n == null || !Number.isFinite(n) || n === 0 ? n : Number(n.toPrecision(d)));

export function writeAssets(sourceId, rows) {
  rows.sort((a, b) => a.asset_id.localeCompare(b.asset_id) || a.field_key.localeCompare(b.field_key));
  writeJson(`datasets/${sourceId}/assets.json`, rows);
}

// Compact history: one line per series keeps git diffs small.
export function writeHistory(sourceId, hist, extra = {}, name = 'history.json') {
  const p = path.join(ROOT, 'datasets', sourceId, name);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const head = { ...extra, dates: hist.dates };
  const lines = Object.entries(hist.rates).map(([c, v]) => `  ${JSON.stringify(c)}: ${JSON.stringify(v)}`);
  const json = JSON.stringify(head).slice(0, -1) + `,\n "rates": {\n${lines.join(',\n')}\n }\n}\n`;
  fs.writeFileSync(p, json);
}
