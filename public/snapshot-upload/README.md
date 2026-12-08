---
license: other
license_name: mixed-open-licenses
license_link: https://diplomatica.io/sources/
pretty_name: Diplomatica Factbook
language: [en]
tags: [countries, geography, demographics, economics, factbook, world-factbook, open-data]
task_categories: [question-answering, table-question-answering]
size_categories: [10K<n<100K]
configs:
  - config_name: facts
    data_files: facts.csv
    default: true
  - config_name: entities
    data_files: entities.csv
  - config_name: fields
    data_files: fields.csv
---

# Diplomatica Factbook: open country facts (successor to the CIA World Factbook)

Current facts about 261 countries, territories and oceans across 248 fields, one row per fact, each with its period, source, license and citation. Starts from the final CIA World Factbook (public domain, discontinued February 2026) with newer figures from U.S. government and other open sources.

Website: https://diplomatica.io · API: https://diplomatica.io/data/ · MCP server: https://diplomatica.io/mcp-server/ · Snapshot date: 2026-12-06

## Files

| File | Rows | What it is |
| --- | --- | --- |
| facts.csv / facts.jsonl | 32689 | One current fact per entity and field |
| entities.csv | 261 | Countries, territories and oceans with ISO, M49 and CIA codes |
| fields.csv | 248 | Field keys (`category.field_name`, never renamed), labels and units |
| sources.csv | 19 | Publisher, dataset and license of each source |

Each fact row has `period` (the year the figure describes; most values are estimates), `source`, `license_id`, a ready-made `cite` string and the fact's permanent `url`. `value_text` is the value as published; `value_num` is its number where there is one.

## Licenses

Each row keeps the license of its source. Only rows that allow commercial reuse without conditions are included:

- Public domain (US government work): 28833 rows
- Creative Commons Attribution 4.0: 3274 rows
- Creative Commons Attribution 3.0 IGO: 335 rows
- CC0 1.0 Universal: 239 rows
- PCBS terms of use (attribution, modelled on Creative Commons Attribution): 2 rows
- Open Government Data License, version 1.0 (Taiwan): 6 rows

Public-domain and CC0 rows may be used for anything. The other rows need attribution to their source, which the `cite` column gives. Please credit "Diplomatica Factbook (diplomatica.io)" when you use the dataset. Full license texts: https://diplomatica.io/sources/

## Not included

History, forecasts and premium fields, and rows whose source terms are still under review. The website shows those with their own labels.

## Citation

Diplomatica Factbook (2026). Diplomatica Factbook: open country facts (successor to the CIA World Factbook). https://diplomatica.io
