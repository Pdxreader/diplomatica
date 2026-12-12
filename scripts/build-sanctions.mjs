#!/usr/bin/env node
// Builds datasets/sanctions-regimes from data/sanctions-regimes.json, the hand-compiled
// list of US (OFAC), UK and UN Security Council sanctions programs and the places each
// country program is named for. Run after editing that file:
//
//   npm run build:sanctions
//
// Facts here are which programs exist and whom they are named for, written in our own
// words with a link to each official page, so the dataset is CC0 like other derived data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sanctions-regimes.json'), 'utf8'));
const OUT = path.join(ROOT, 'datasets/sanctions-regimes/observations');
export const AUTH = {
  us: { key: 'sanctions.us_programs', who: 'United States (OFAC)', list: SRC.lists.us },
  uk: { key: 'sanctions.uk_regimes', who: 'United Kingdom', list: SRC.lists.uk },
  un: { key: 'sanctions.un_regimes', who: 'UN Security Council', list: SRC.lists.un },
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildRows(src = SRC) {
  const by = new Map();
  for (const r of src.regimes) for (const t of r.targets) {
    if (!by.has(t)) by.set(t, { us: [], uk: [], un: [] });
    by.get(t)[r.authority].push(r);
  }
  const base = { period: src.checked, as_of: src.checked, source_id: 'sanctions-regimes', license_id: 'cc0-1.0', method: 'compiled', retrieved_at: src.checked };
  const rows = new Map();
  for (const [id, a] of [...by].sort(([x], [y]) => x.localeCompare(y))) {
    const out = [];
    for (const k of ['un', 'uk', 'us']) {
      if (!a[k].length) continue;
      out.push({ ...base, entity_id: id, field_key: AUTH[k].key, url: AUTH[k].list,
        value: { list: a[k].map((r) => `<a href="${esc(r.url)}">${esc(r.name)}</a>${r.note ? ` (${esc(r.note.replace(/\.$/, ''))})` : ''}`) },
        unit: null });
    }
    const n = a.us.length + a.uk.length + a.un.length;
    out.push({ ...base, entity_id: id, field_key: 'sanctions.country_programs', value: n, value_num: n, unit: 'programs', url: 'https://diplomatica.io/sanctions/',
      note: 'Country sanctions programs of the United States, the United Kingdom and the UN Security Council named for this place. Most target named people, companies and groups rather than the whole country.' });
    rows.set(id, out);
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = buildRows();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [id, r] of rows) fs.writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify(r, null, 1) + '\n');
  console.log(`sanctions-regimes: ${rows.size} places, ${SRC.regimes.length} programs.`);
}
