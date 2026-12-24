#!/usr/bin/env node
// Builds the Country Data Pack for licensed buyers (see docs/bulk-data-license.md):
// only rows whose license allows commercial reuse without conditions (scripts/lib/export.mjs),
// organized into ready-to-use tables (scripts/lib/data-pack.mjs), each as CSV and Parquet,
// with a field catalog, a Frictionless datapackage.json, LICENSES.md, a README with DuckDB
// and pandas examples, and release files: RELEASE.json, CHANGELOG.md, SHA256SUMS and
// changes-since-last.csv (compared with the previous release folder, by row_id).
//
// Usage:
//   npm run build:pack -- [out-dir] [--previous <last-release-dir>] [--version 2026.12.20]
//   (default out-dir: exports/bulk/<version>)
// Nothing is uploaded or sold: this only writes files.

import fs from 'node:fs';
import path from 'node:path';
import { parquetWriteBuffer } from 'hyparquet-writer';
import { assemblePack, datapackage, DESCRIBE } from './lib/data-pack-repo.mjs';
import { toCsv, csvBuffer, sha256, diffRows, columnType } from './lib/data-pack.mjs';
import { EXTRA_NOTICES } from './lib/data-pack-extras.mjs';
import { BUSINESS_NOTICES } from './lib/data-pack-business.mjs';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const PREVIOUS = opt('--previous');
const BUILD_DATE = new Date().toISOString().slice(0, 10);
const VERSION = opt('--version') ?? BUILD_DATE.replace(/-/g, '.');
if (!/^\d{4}\.\d{2}\.\d{2}(\.\d+)?$/.test(VERSION)) throw new Error(`version must look like 2026.12.20 (got ${VERSION})`);
const OUT = path.resolve(args[0] ?? path.join('exports/bulk', VERSION));

const pack = assemblePack({ buildDate: BUILD_DATE });
fs.mkdirSync(OUT, { recursive: true });
const written = new Map(); // file -> Buffer
const write = (file, content) => { const buf = Buffer.isBuffer(content) ? content : Buffer.from(content); fs.writeFileSync(path.join(OUT, file), buf); written.set(file, buf); };

// Parquet keeps numbers as numbers, true/false as booleans, and blanks as nulls.
const PARQUET_TYPE = { number: 'DOUBLE', integer: 'INT32', boolean: 'BOOLEAN', string: 'STRING', date: 'STRING' };
function parquet(cols, rows, numeric) {
  const columnData = cols.map((c) => {
    const kind = columnType(c, numeric);
    const type = PARQUET_TYPE[kind];
    return {
      name: c, type,
      data: rows.map((r) => {
        const v = r[c];
        if (v == null || v === '') return null;
        if (kind === 'number') return Number.isFinite(Number(v)) ? Number(v) : null;
        if (kind === 'integer') return Number.isInteger(Number(v)) ? Number(v) : null;
        if (kind === 'boolean') return Boolean(v);
        return String(v);
      }),
    };
  });
  return Buffer.from(parquetWriteBuffer({ columnData }));
}

const files = {};
for (const t of pack.tables) {
  const numeric = new Set(t.numericKeys ?? []);
  write(`${t.file}.csv`, csvBuffer(t.columns, t.rows));
  write(`${t.file}.parquet`, parquet(t.columns, t.rows, numeric));
  if (t.jsonl) write(`${t.file}.jsonl`, t.rows.map((r) => JSON.stringify(Object.fromEntries(t.columns.map((c) => [c, r[c] ?? null])))).join('\n') + '\n');
  const buf = written.get(`${t.file}.csv`);
  files[t.name] = { path: `${t.file}.csv`, bytes: buf.length, hash: sha256(buf) };
}

// What changed since the previous release (by row_id). The first release has no
// previous folder, so its change file has the header only.
const obs = pack.tables.find((t) => t.name === 'observations').rows;
let prevRows = null, prevRelease = null;
if (PREVIOUS) {
  const p = path.resolve(PREVIOUS);
  prevRows = fs.readFileSync(path.join(p, 'observations.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  prevRelease = fs.existsSync(path.join(p, 'RELEASE.json')) ? JSON.parse(fs.readFileSync(path.join(p, 'RELEASE.json'), 'utf8')) : null;
}
const changes = prevRows ? diffRows(prevRows, obs) : [];
write('changes-since-last.csv', toCsv(pack.changeColumns, changes));
const count = (k) => changes.filter((c) => c.change === k).length;

// LICENSES.md: every license in the pack, its rows, sources and credit line.
const licRows = new Map();
// Rows of every table that carries its own license (latest repeats observations; grounding
// passages cite observation rows).
for (const t of pack.tables) {
  if (!t.columns.includes('license_id') || t.name === 'latest' || t.name === 'grounding_chunks') continue;
  for (const r of t.rows) { if (!r.license_id) continue; const l = licRows.get(r.license_id) ?? { rows: 0, sources: new Set() }; l.rows++; l.sources.add(r.source_id); licRows.set(r.license_id, l); }
}
const srcRows = new Map(pack.tables.find((t) => t.name === 'sources').rows.map((s) => [s.id, s]));
const srcName = (id) => { const s = srcRows.get(id) ?? pack.sources.get(id); return s ? `${s.publisher}${s.dataset ? `, ${s.dataset}` : ''}` : id; };
write('LICENSES.md', `# Licenses in the Diplomatica Country Data Pack ${VERSION}

Every row in this pack comes from a source whose license allows commercial use and resale without conditions beyond credit. Rows under licenses that forbid resale, ask for share-alike, or are still under review are left out before any file is written.

Each row carries its \`license_id\` and \`source_id\`. Rows with \`attribution_required = true\` need a credit to their source wherever you show them; the line under each license below is a ready-made credit.

The terms between you and Diplomatica are in your signed data license, which this file does not replace.

${[...licRows].sort((a, b) => b[1].rows - a[1].rows).map(([id, l]) => {
  const lic = pack.licenses.get(id) ?? {};
  return `## ${lic.name ?? id} (\`${id}\`)

- Rows: ${l.rows.toLocaleString('en-US')}
- License text: ${lic.url ?? 'n/a'}
- Credit: ${lic.attribution_template ?? 'none needed'}
- Sources: ${[...l.sources].sort().map(srcName).join('; ')}
`;
}).join('\n')}
## Notices for the add-ons

${[...EXTRA_NOTICES, ...BUSINESS_NOTICES].map((t) => `- ${t}`).join('\n')}

## Left out on purpose

${Object.entries(pack.refused).map(([id, n]) => `- \`${id}\`: ${n.toLocaleString('en-US')} rows (${pack.licenses.get(id)?.name ?? id})`).join('\n')}
- Not carried at all: Freedom House, WHO, ITU, IMF, UN Comtrade, V-Dem, UNESCO UIS, FAOSTAT.
`);

// README.md: what each file is, how to load it, what the flags mean.
const tableRow = (t) => `| ${t.file}.csv / .parquet${t.jsonl ? ' / .jsonl' : ''} | ${t.rows.length.toLocaleString('en-US')} | ${t.description} |`;
const flagCols = ['tags', 'audience', 'value_kind', 'is_latest', 'is_stale', 'diverges_from', 'attribution_required'];
write('README.md', `# Diplomatica Country Data Pack, release ${VERSION}

Cited facts about ${pack.tables[0].rows.length} countries, territories and oceans, organized into ready-to-use tables. Every row keeps its source, license and period. Built ${BUILD_DATE}. Schema version ${pack.schemaVersion}.

## Files

| File | Rows | What it is |
| --- | --- | --- |
${pack.tables.map(tableRow).join('\n')}
| changes-since-last.csv | ${changes.length.toLocaleString('en-US')} | Rows added, changed or removed since ${prevRelease?.version ? `release ${prevRelease.version}` : 'the last release (empty in the first release)'} |
| datapackage.json | | Frictionless Data Package: every table's columns, types, keys and descriptions |
| LICENSES.md | | Licenses, sources and ready-made credit lines |
| RELEASE.json, SHA256SUMS | | Release number, file sizes and SHA-256 checksums |
| CHANGELOG.md | | What changed in each release |

CSV files are UTF-8 with a header row; blank means no value. Parquet files hold the same rows with numbers stored as numbers and true/false as booleans.

## How the tables fit together

- \`entity_id\` joins every table to \`countries\`, which carries ISO 2/3/numeric, UN M49, CIA and World Bank codes, so you can join on whatever code your own data uses.
- \`field_key\` (\`category.field_name\`, never renamed) joins to \`fields\`, the catalog with each field's definition, unit, tags and coverage.
- \`source_id\` joins to \`sources\`; \`license_id\` is explained in LICENSES.md.
- \`row_id\` is stable: the same place, field, period and source keep the same id in every release, so you can update a copy in place from \`changes-since-last.csv\`.

## Tags and quality flags (observations)

${flagCols.map((c) => `- \`${c}\`: ${DESCRIBE[c]}.`).join('\n')}

## Quick start

\`\`\`sql
-- DuckDB: the ten largest economies with GDP per person
SELECT entity_name, value_num AS gdp_usd, per_person AS gdp_per_person, period, rank
FROM 'latest.parquet'
WHERE field_key = 'economy.gdp_nominal' AND kind = 'sovereign'
ORDER BY rank LIMIT 10;

-- Join your own table on ISO alpha-2 codes
SELECT c.entity_id, c.wb_income_group, l.*
FROM 'countries.parquet' c JOIN 'latest-wide.parquet' l USING (entity_id)
WHERE c.iso2 = 'KE';

-- Facts safe for a children's product: leave out the security audience
SELECT * FROM 'observations.parquet' WHERE audience = 'general' AND is_latest;
\`\`\`

\`\`\`python
import pandas as pd
panel = pd.read_parquet("country-year.parquet")      # one row per place and year
panel[panel.entity_id == "japan"][["year", "people.population", "economy.gdp_nominal"]]
\`\`\`

## Check your download

\`\`\`sh
sha256sum -c SHA256SUMS
\`\`\`

Questions: hello@diplomatica.io · ${pack.site}/bulk-data-license/
`);

// CHANGELOG.md: newest release first, older entries kept from the previous folder.
const oldLog = PREVIOUS && fs.existsSync(path.join(path.resolve(PREVIOUS), 'CHANGELOG.md'))
  ? fs.readFileSync(path.join(path.resolve(PREVIOUS), 'CHANGELOG.md'), 'utf8').replace(/^# Changelog\s*/, '') : '';
const entry = `## ${VERSION} (${BUILD_DATE})

- ${obs.length.toLocaleString('en-US')} rows, ${pack.tables[1].rows.length} fields, ${pack.tables[2].rows.length} sources, schema ${pack.schemaVersion}.
${prevRows ? `- Since ${prevRelease?.version ?? 'the previous release'}: ${count('added').toLocaleString('en-US')} rows added, ${count('changed').toLocaleString('en-US')} changed, ${count('removed').toLocaleString('en-US')} removed (see changes-since-last.csv).` : '- First release.'}
`;
write('CHANGELOG.md', `# Changelog\n\n${entry}\n${oldLog}`.trimEnd() + '\n');

write('datapackage.json', JSON.stringify(datapackage(pack, { version: VERSION, files }), null, 2) + '\n');

// RELEASE.json and SHA256SUMS cover every file written above.
const list = [...written].sort(([a], [b]) => a.localeCompare(b)).map(([file, buf]) => ({ file, bytes: buf.length, sha256: sha256(buf) }));
write('RELEASE.json', JSON.stringify({
  name: 'Diplomatica Country Data Pack', version: VERSION, built: BUILD_DATE, schema_version: pack.schemaVersion,
  previous_version: prevRelease?.version ?? null, rows: obs.length,
  changes: prevRows ? { added: count('added'), changed: count('changed'), removed: count('removed') } : null,
  left_out_by_license: pack.refused, files: list,
}, null, 2) + '\n');
const sums = [...list, { file: 'RELEASE.json', sha256: sha256(written.get('RELEASE.json')) }].sort((a, b) => a.file.localeCompare(b.file));
fs.writeFileSync(path.join(OUT, 'SHA256SUMS'), sums.map((f) => `${f.sha256}  ${f.file}`).join('\n') + '\n');

const mb = [...written.values()].reduce((a, b) => a + b.length, 0) / 1e6;
console.log(`data pack ${VERSION}: ${obs.length} rows, ${written.size + 1} files, ${mb.toFixed(1)} MB in ${OUT}${prevRows ? `; ${changes.length} changes since ${prevRelease?.version ?? PREVIOUS}` : ''}`);
