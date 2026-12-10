// Shared numbers for ranking charts: the top-N bars and five quantile classes for
// the world map. Pages and the embed widget draw from the same rows, so a chart
// never disagrees with the table beside it.
import fs from 'node:fs';
import path from 'node:path';
import { formatNum } from './data.js';

let map;
export const worldMap = () => (map ??= JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/world-map.json'), 'utf8')));

// Chart labels drop the unit words that the caption already gives, so values fit on phones.
const short = (t) => String(t).replace(/ a month( \(PPP\))?$/, '').replace(/ hours a week$/, ' h');
export function bars(rows, f, n = 15) {
  const top = rows.slice(0, n);
  const max = Math.max(...top.map((r) => Math.abs(r.obs.value_num)), 1e-9);
  return top.map((r) => ({ ...r, pct: Math.max(0.5, (Math.abs(r.obs.value_num) / max) * 100), text: short(formatNum(r.obs, f)) }));
}

// Quantile classes (5 bins). Returns { classOf(entityId), legend: [{ from, to }] }.
// `format(obs, f)` formats the legend values (translated pages pass their own).
export function classes(rows, f, format) {
  const vals = rows.map((r) => r.obs.value_num).sort((a, b) => a - b);
  if (vals.length < 5) return { classOf: () => null, legend: [] };
  const q = (p) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))];
  const cuts = [q(0.2), q(0.4), q(0.6), q(0.8)];
  const byId = new Map(rows.map((r) => [r.entity.id, r.obs.value_num]));
  const fmt = (v) => short((format ?? formatNum)({ ...rows[0].obs, value_num: v, value: v }, f));
  const edges = [vals[0], ...cuts, vals.at(-1)];
  return {
    classOf: (id) => { const v = byId.get(id); if (v == null) return null; let c = 0; while (c < 4 && v >= cuts[c]) c++; return c; },
    legend: edges.slice(0, 5).map((from, i) => ({ from: fmt(from), to: fmt(edges[i + 1]) })),
  };
}
