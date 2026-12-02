# Datasets

Each folder here is one **source**. The site and the API pick up every folder
automatically: drop a new one in, run `npm test`, and its facts appear on country
pages, field pages, rankings and `/v1` responses.

This follows the data scope spec (Part 4): facts are **observation** rows, and pages
read a **current value** view (latest period per entity and field, then the
source with the highest `priority`). Nothing is overwritten; a newer value is a
new row.

```
datasets/<source-id>/
  source.json         one source row
  fields.json         field catalog rows this source introduces (optional)
  observations.json   observation rows (or an observations/ folder of per-entity files)
```

## source.json

```json
{
  "id": "wb-wdi",
  "publisher": "World Bank",
  "dataset": "World Development Indicators",
  "url": "https://data.worldbank.org/",
  "license_id": "cc-by-4.0",
  "cadence": "quarterly",
  "priority": 50,
  "last_checked": "2026-12-02"
}
```

`license_id` must exist in `data/licenses.json`. Priority: the Factbook import is 10,
Diplomatica's derived values are 20; fresh official sources should be 50 or more so
they win when they cover the same period.

## fields.json

```json
[
  {
    "key": "economy.gdp_growth_real",
    "category": "economy",
    "label": "Real GDP growth rate",
    "description": "Annual change in real GDP.",
    "unit": "percent",
    "value_type": "number",
    "factbook_name": "Real GDP growth rate",
    "tier": "free",
    "rankable": true,
    "higher_is": "better"
  }
]
```

Keys are `category.field_name` in snake case and never change once published. Reuse an
existing key (see `datasets/cia-factbook/fields.json` or `/v1/fields.json`) when your source
measures the same thing; only list new keys here. Categories are listed in
`scripts/lib/fields.mjs`. `tier: "premium"` keeps a field off public pages and the public API.

## observations.json

```json
[
  {
    "entity_id": "france",
    "field_key": "economy.gdp_growth_real",
    "value": 1.1,
    "value_num": 1.1,
    "unit": "percent",
    "period": "2025",
    "as_of": "2026-10-14",
    "source_id": "wb-wdi",
    "license_id": "cc-by-4.0",
    "method": "reported",
    "note": null,
    "retrieved_at": "2026-12-02"
  }
]
```

Instead of `entity_id` you can give `iso3` (e.g. `"FRA"`) or `gec` (the CIA code, e.g. `"FR"`).
`method` is one of `reported`, `estimate`, `derived`, `factbook_final`.

## Current sources

- `cia-factbook/`: the final CIA World Factbook edition, built by `npm run import:factbook`.
- `diplomatica-derived/`: values we calculate (population density), built by `npm run build:derived`.
  It is the smallest working example of a dataset.
