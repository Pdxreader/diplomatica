#!/usr/bin/env node
// Builds the free open-data snapshot published on Hugging Face, Kaggle, Zenodo and AWS:
// the current value of every public field for every entity, one row per fact.
// Only rows whose license allows commercial reuse without conditions go in (the same
// gate as paid bulk files), so `facts-cited`, third-party and community rows stay out.
// History, forecasts and premium fields are not included.
//
// Usage: node scripts/export-snapshot.mjs [out-dir]   (default: exports/open-snapshot)

import fs from 'node:fs';
import path from 'node:path';
import { parquetWriteBuffer } from 'hyparquet-writer';
import { getEntities, currentValues, fact, getField, getLicenses, publicFields, getSources, SITE } from '../src/lib/data.js';

const OUT = path.resolve(process.argv[2] || 'exports/open-snapshot');
const DATE = new Date().toISOString().slice(0, 10);
const licenses = getLicenses();

const esc = (v) => (v == null ? '' : /[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = (cols, rows) => [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
// Objects and lists from the source become readable text: "label: value; label: value".
const flat = (v) => (v == null ? null : typeof v !== 'object' ? String(v) : Array.isArray(v) ? v.map(flat).join('; ') : Object.entries(v).map(([k, x]) => (k === 'text' ? flat(x) : `${k}: ${flat(x)}`)).join('; '));

const rows = [];
const refused = {};
const usedSources = new Set();
for (const e of getEntities()) {
  for (const obs of currentValues(e.id).values()) {
    if (licenses.get(obs.license_id)?.commercial !== 'yes') { refused[obs.license_id] = (refused[obs.license_id] ?? 0) + 1; continue; }
    const f = fact(e, obs);
    usedSources.add(obs.source_id);
    rows.push({
      entity_id: e.id, entity_name: e.name, iso3: e.iso3 ?? '', kind: e.kind,
      field_key: f.field, field_label: f.label, category: getField(f.field)?.category,
      value_text: flat(f.value), value_num: f.value_num, unit: f.unit, period: f.period,
      source_id: f.source.id, source: f.source.name, license_id: f.license.id, cite: f.cite, url: f.url,
    });
  }
}

fs.mkdirSync(OUT, { recursive: true });
const factCols = ['entity_id', 'entity_name', 'iso3', 'kind', 'field_key', 'field_label', 'category', 'value_text', 'value_num', 'unit', 'period', 'source_id', 'source', 'license_id', 'cite', 'url'];
fs.writeFileSync(path.join(OUT, 'facts.csv'), csv(factCols, rows));
fs.writeFileSync(path.join(OUT, 'facts.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'entities.csv'), csv(['id', 'name', 'name_official', 'kind', 'region', 'iso2', 'iso3', 'm49', 'gec', 'capital', 'parent_id'], getEntities()));
fs.writeFileSync(path.join(OUT, 'fields.csv'), csv(['key', 'label', 'category', 'unit', 'value_type', 'rankable'], publicFields()));
const sources = [...getSources().values()].filter((s) => usedSources.has(s.id));
fs.writeFileSync(path.join(OUT, 'sources.csv'), csv(['id', 'publisher', 'dataset', 'url', 'license_id'], sources));

// Parquet copies of the same tables, for Athena, DuckDB, pandas and Spark. Numbers stay
// numbers (value_num, rankable); everything else is text, and blanks are nulls.
const NUM = new Set(['value_num']);
const BOOL = new Set(['rankable']);
const parquet = (file, cols, list) => {
  const columnData = cols.map((c) => {
    const type = NUM.has(c) ? 'DOUBLE' : BOOL.has(c) ? 'BOOLEAN' : 'STRING';
    const data = list.map((r) => {
      const v = r[c];
      if (v == null || v === '') return null;
      if (type === 'DOUBLE') return Number.isFinite(Number(v)) ? Number(v) : null;
      if (type === 'BOOLEAN') return Boolean(v);
      return String(v);
    });
    return { name: c, data, type };
  });
  fs.writeFileSync(path.join(OUT, file), Buffer.from(parquetWriteBuffer({ columnData })));
};
parquet('facts.parquet', factCols, rows);
parquet('entities.parquet', ['id', 'name', 'name_official', 'kind', 'region', 'iso2', 'iso3', 'm49', 'gec', 'capital', 'parent_id'], getEntities());
parquet('fields.parquet', ['key', 'label', 'category', 'unit', 'value_type', 'rankable'], publicFields());
parquet('sources.parquet', ['id', 'publisher', 'dataset', 'url', 'license_id'], sources);

const title = 'Diplomatica Factbook: open country facts (successor to the CIA World Factbook)';
const summary = `Current facts about ${getEntities().length} countries, territories and oceans across ${publicFields().length} fields, one row per fact, each with its period, source, license and citation. Starts from the final CIA World Factbook (public domain, discontinued February 2026) with newer figures from U.S. government and other open sources.`;
const licenseList = [...new Set(rows.map((r) => r.license_id))].map((id) => `- ${licenses.get(id).name}: ${rows.filter((r) => r.license_id === id).length} rows`).join('\n');

// Hugging Face dataset card (README.md with YAML front matter).
fs.writeFileSync(path.join(OUT, 'README.md'), `---
license: other
license_name: mixed-open-licenses
license_link: ${SITE}/sources/
pretty_name: Diplomatica Factbook
language: [en]
tags: [countries, geography, demographics, economics, factbook, world-factbook, open-data, parquet, mcp]
task_categories: [question-answering, table-question-answering]
size_categories: [${rows.length < 1e5 ? '10K<n<100K' : '100K<n<1M'}]
configs:
  - config_name: facts
    data_files: facts.parquet
    default: true
  - config_name: entities
    data_files: entities.parquet
  - config_name: fields
    data_files: fields.parquet
  - config_name: sources
    data_files: sources.parquet
---

# ${title}

${summary}

Website: ${SITE} · API: ${SITE}/data/ · MCP server: ${SITE}/mcp-server/ · Snapshot date: ${DATE}

## Files

| File | Rows | What it is |
| --- | --- | --- |
| facts.csv / facts.jsonl / facts.parquet | ${rows.length} | One current fact per entity and field |
| entities.csv / .parquet | ${getEntities().length} | Countries, territories and oceans with ISO, M49 and CIA codes |
| fields.csv / .parquet | ${publicFields().length} | Field keys (\`category.field_name\`, never renamed), labels and units |
| sources.csv / .parquet | ${sources.length} | Publisher, dataset and license of each source |

The Parquet files hold the same rows as the CSV files, with \`value_num\` stored as a number, for Amazon Athena, DuckDB, pandas and Spark.

Each fact row has \`period\` (the year the figure describes; most values are estimates), \`source\`, \`license_id\`, a ready-made \`cite\` string and the fact's permanent \`url\`. \`value_text\` is the value as published; \`value_num\` is its number where there is one.

## Quick start

\`\`\`python
import pandas as pd
facts = pd.read_parquet("https://huggingface.co/datasets/jedduffield/diplomatica-factbook/resolve/main/facts.parquet")
facts[(facts.entity_id == "japan") & (facts.field_key == "people.population")][["value_num", "period", "cite"]]
\`\`\`

\`\`\`sql
-- DuckDB
SELECT entity_name, value_num, period
FROM 'https://huggingface.co/datasets/jedduffield/diplomatica-factbook/resolve/main/facts.parquet'
WHERE field_key = 'economy.gdp_per_capita_ppp' AND kind = 'sovereign'
ORDER BY value_num DESC LIMIT 10;
\`\`\`

Or \`datasets.load_dataset("jedduffield/diplomatica-factbook", "facts")\`.

Starter notebooks (explore the snapshot; call the API and MCP server) are in \`notebooks/\`. The same facts are live, with no key, in the JSON API (${SITE}/v1/) and the MCP server (${SITE}/mcp). Ready-made n8n, LangChain, CrewAI and Claude templates: https://github.com/Pdxreader/diplomatica-examples

## Licenses

Each row keeps the license of its source. Only rows that allow commercial reuse without conditions are included:

${licenseList}

Public-domain and CC0 rows may be used for anything. The other rows need attribution to their source, which the \`cite\` column gives. Please credit "Diplomatica Factbook (diplomatica.io)" when you use the dataset. Full license texts: ${SITE}/sources/

## Not included

History, forecasts and premium fields, and rows whose source terms are still under review. The website shows those with their own labels.

## Citation

Diplomatica Factbook (${DATE.slice(0, 4)}). ${title}. ${SITE}
`);

// Kaggle dataset metadata.
fs.writeFileSync(path.join(OUT, 'dataset-metadata.json'), JSON.stringify({
  title: 'Diplomatica Factbook: Open Country Facts',
  subtitle: 'Cited successor to the CIA World Factbook: 261 places, sourced facts',
  id: 'KAGGLE_USERNAME/diplomatica-factbook',
  licenses: [{ name: 'other' }],
  keywords: ['countries', 'geography', 'demographics', 'economics'],
  description: summary + `\n\nWebsite: ${SITE}. See README.md for files, licenses and citation.`,
  resources: [
    { path: 'facts.csv', description: 'One current fact per entity and field, with period, source, license and citation' },
    { path: 'entities.csv', description: 'Countries, territories and oceans' },
    { path: 'fields.csv', description: 'Field catalog' },
    { path: 'sources.csv', description: 'Sources' },
  ],
}, null, 2) + '\n');

// Zenodo deposit metadata (gives the snapshot a DOI).
fs.writeFileSync(path.join(OUT, '.zenodo.json'), JSON.stringify({
  title, upload_type: 'dataset', description: summary, version: DATE, publication_date: DATE,
  license: 'other-open', creators: [{ name: 'Diplomatica Factbook' }],
  keywords: ['countries', 'World Factbook', 'open data', 'geography', 'demographics'],
  related_identifiers: [{ identifier: SITE, relation: 'isSupplementTo', resource_type: 'dataset' }],
}, null, 2) + '\n');

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ built: new Date().toISOString(), rows: rows.length, left_out_by_license: refused }, null, 2) + '\n');
console.log(`open snapshot: ${rows.length} facts to ${OUT}; left out ${JSON.stringify(refused)}`);
