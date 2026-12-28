// Shared helpers for the pack add-on fetchers in scripts/pack-extras/. Raw downloads and
// their parsed tables go to exports/raw/<source>/ (git-ignored): these add-ons are sold in
// the Country Data Pack only and are not published on the site or committed. Only counts
// (data/pack-extras-summary.json) are committed, so the page can show real numbers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const RAW = path.join(ROOT, 'exports/raw');
export const entities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/entities.json'), 'utf8'));
const unique = (key) => {
  const count = new Map();
  for (const e of entities) if (e[key]) count.set(e[key], (count.get(e[key]) ?? 0) + 1);
  return new Map(entities.filter((e) => e[key] && count.get(e[key]) === 1).map((e) => [e[key], e.id]));
};
export const entityByIso3 = unique('iso3');
export const entityByIso2 = unique('iso2');
export function writeRaw(source, file, data) {
  const dir = path.join(RAW, source);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, file), typeof data === 'string' ? data : JSON.stringify(data) + '\n');
}
export const readRaw = (source, file) => {
  const p = path.join(RAW, source, file);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
};
export async function download(url, { headers = {} } = {}) {
  let last;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'DiplomaticaFactbook-pack/1.0 (+https://diplomatica.io/bulk-data-license/)', ...headers } });
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) { last = err; await new Promise((r) => setTimeout(r, 3000 * 2 ** i)); }
  }
  throw last;
}
