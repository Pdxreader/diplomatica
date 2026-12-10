// Checks every dataset in datasets/ against the schema, so new datasets slot in safely.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const entities = read('data/entities.json');
const licenses = new Set(read('data/licenses.json').map((l) => l.id));
const ids = new Set(entities.flatMap((e) => [e.id, e.iso3].filter(Boolean)));
const gecs = new Set(entities.map((e) => e.gec));
const dirs = fs.readdirSync(path.join(ROOT, 'datasets'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const KEY = /^[a-z]+\.[a-z0-9_]+$/;
const allFields = new Set(dirs.flatMap((d) => (fs.existsSync(path.join(ROOT, 'datasets', d, 'fields.json')) ? read(`datasets/${d}/fields.json`).map((f) => f.key) : [])));

test('entities have unique ids and required columns', () => {
  const seen = new Set();
  for (const e of entities) {
    assert.match(e.id, /^[a-z0-9-]+$/, e.id);
    assert.ok(!seen.has(e.id), `duplicate ${e.id}`);
    seen.add(e.id);
    assert.ok(e.name && e.gec && e.kind && e.region, e.id);
    assert.ok(['sovereign', 'dependency', 'disputed', 'ocean', 'world', 'other'].includes(e.kind), `${e.id} kind ${e.kind}`);
  }
});

for (const d of dirs) {
  test(`dataset ${d} is valid`, () => {
    const src = read(`datasets/${d}/source.json`);
    for (const k of ['id', 'publisher', 'dataset', 'url', 'license_id', 'priority']) assert.ok(src[k] != null, `${d}/source.json missing ${k}`);
    assert.ok(licenses.has(src.license_id), `${d}: unknown license ${src.license_id}; add it to data/licenses.json`);

    if (fs.existsSync(path.join(ROOT, 'datasets', d, 'fields.json'))) {
      for (const f of read(`datasets/${d}/fields.json`)) {
        assert.match(f.key, KEY, `${d}: bad field key ${f.key}`);
        assert.equal(f.key.split('.')[0], f.category, `${d}: ${f.key} category mismatch`);
        assert.ok(['free', 'premium'].includes(f.tier), `${d}: ${f.key} tier`);
        assert.ok(['better', 'worse', 'neutral'].includes(f.higher_is), `${d}: ${f.key} higher_is`);
      }
    }

    // Finance datasets describe currencies and coins, not places: rows carry asset_id
    // and live in assets.json (see scripts/finance/lib.mjs).
    if (src.scope === 'finance') {
      const financeKeys = new Set(read('data/finance-fields.json').map((f) => f.key));
      const assets = read(`datasets/${d}/assets.json`);
      assert.ok(assets.length > 0, `${d} has no asset rows`);
      for (const r of assets) {
        assert.match(r.asset_id, /^(currency:[a-z]{3}|crypto:[a-z0-9-]+)$/, `${d}: bad asset_id ${r.asset_id}`);
        assert.ok(financeKeys.has(r.field_key), `${d}: field ${r.field_key} is not in data/finance-fields.json`);
        assert.equal(r.source_id, src.id, `${d}: row source_id ${r.source_id} differs from source.json`);
        assert.ok(licenses.has(r.license_id), `${d}: unknown license ${r.license_id}`);
        assert.ok(r.as_of && r.period, `${d}: ${r.asset_id} ${r.field_key} missing as_of or period`);
        assert.ok(typeof r.value_num === 'number' && Number.isFinite(r.value_num), `${d}: ${r.asset_id} ${r.field_key} not a number`);
      }
      return;
    }

    const rows = [];
    const file = path.join(ROOT, 'datasets', d, 'observations.json');
    const dir = path.join(ROOT, 'datasets', d, 'observations');
    if (fs.existsSync(file)) rows.push(...read(`datasets/${d}/observations.json`));
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) rows.push(...read(`datasets/${d}/observations/${f}`));
    assert.ok(rows.length > 0, `${d} has no observations`);
    for (const r of rows) {
      const known = ids.has(r.entity_id) || ids.has(r.iso3) || gecs.has(r.gec);
      assert.ok(known, `${d}: unknown entity ${r.entity_id ?? r.iso3 ?? r.gec}`);
      assert.ok(allFields.has(r.field_key), `${d}: field ${r.field_key} is not in any fields.json`);
      assert.equal(r.source_id, src.id, `${d}: row source_id ${r.source_id} differs from source.json`);
      assert.ok(licenses.has(r.license_id), `${d}: unknown license ${r.license_id}`);
      assert.ok(r.as_of, `${d}: ${r.field_key} missing as_of`);
    }
  });
}

test('field keys are short, aliases are unique, methods are known', async () => {
  const { METHODS } = await import('../scripts/lib/fields.mjs');
  const fields = dirs.flatMap((d) => (fs.existsSync(path.join(ROOT, 'datasets', d, 'fields.json')) ? read(`datasets/${d}/fields.json`) : []));
  const keys = new Set(fields.map((f) => f.key));
  const aliasSeen = new Set();
  for (const f of fields) {
    assert.ok(f.key.length <= 40, `${f.key} is over 40 characters`);
    assert.ok(!/(19|20)\d{2}/.test(f.key), `${f.key} embeds a year`);
    assert.ok(Array.isArray(f.aliases), `${f.key} needs an aliases array`);
    for (const a of f.aliases) {
      assert.ok(!keys.has(a), `alias ${a} is also a live key`);
      assert.ok(!aliasSeen.has(a), `alias ${a} used twice`);
      aliasSeen.add(a);
    }
  }
  for (const d of dirs) {
    const file = path.join(ROOT, 'datasets', d, 'observations.json');
    const sample = fs.existsSync(file) ? read(`datasets/${d}/observations.json`).slice(0, 500) : [];
    for (const r of sample) assert.ok(METHODS.includes(r.method), `${d}: unknown method ${r.method}`);
  }
});
