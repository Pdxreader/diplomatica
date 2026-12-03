// The current_value view: latest period first, then source priority; forecasts never win.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('current value skips forecasts and prefers latest period, then priority', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dipl-'));
  const w = (p, d) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), JSON.stringify(d)); };
  w('data/entities.json', [{ id: 'x', name: 'X', kind: 'sovereign', gec: 'XX', iso3: 'XXX', region: 'R', region_id: 'r' }]);
  w('data/licenses.json', [{ id: 'l', commercial: 'yes' }]);
  const field = { key: 'economy.g', category: 'economy', label: 'G', tier: 'free', higher_is: 'neutral', aliases: ['economy.old_g'] };
  const obs = (src, period, v, method = 'reported') => ({ entity_id: 'x', field_key: 'economy.old_g', value: v, value_num: v, period, as_of: '2026', source_id: src, license_id: 'l', method });
  w('datasets/a/source.json', { id: 'a', publisher: 'A', dataset: 'A', url: 'u', license_id: 'l', priority: 10 });
  w('datasets/a/fields.json', [field]);
  w('datasets/a/observations.json', [obs('a', '2024', 1), obs('a', '2025', 2)]);
  w('datasets/b/source.json', { id: 'b', publisher: 'B', dataset: 'B', url: 'u', license_id: 'l', priority: 50 });
  w('datasets/b/observations.json', [obs('b', '2025', 3), obs('b', '2027', 9, 'forecast')]);
  const cwd = process.cwd();
  process.chdir(root);
  try {
    const data = await import(`../src/lib/data.js?t=${Date.now()}`);
    const v = data.currentValue('x', 'economy.g');
    assert.equal(v.value_num, 3, 'same period: higher priority wins; forecast skipped');
    assert.equal(data.getField('economy.old_g').key, 'economy.g', 'alias resolves');
  } finally {
    process.chdir(cwd);
  }
});

test('a newer leaders entry drops the Factbook chief of state and head of government lines', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dipl-'));
  const w = (p, d) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), JSON.stringify(d)); };
  w('data/entities.json', [{ id: 'x', name: 'X', kind: 'sovereign', gec: 'XX', iso3: 'XXX', region: 'R', region_id: 'r' }, { id: 'y', name: 'Y', kind: 'sovereign', gec: 'YY', iso3: 'YYY', region: 'R', region_id: 'r' }]);
  w('data/licenses.json', [{ id: 'l', commercial: 'yes' }]);
  const row = (entity_id, field_key, src, value, period) => ({ entity_id, field_key, value, period, as_of: '2026', source_id: src, license_id: 'l', method: 'reported' });
  const exec = { items: [{ label: 'chief of state', text: 'Old King' }, { label: 'head of government', text: 'Old PM' }, { label: 'cabinet', text: 'Council' }] };
  w('datasets/fb/source.json', { id: 'fb', publisher: 'CIA', dataset: 'F', url: 'u', license_id: 'l', priority: 10 });
  w('datasets/fb/fields.json', [{ key: 'government.executive_branch', category: 'government', label: 'Executive branch', tier: 'free', higher_is: 'neutral', aliases: [] }, { key: 'government.leaders', category: 'government', label: 'Current leaders', tier: 'free', higher_is: 'neutral', aliases: [] }]);
  w('datasets/fb/observations.json', [row('x', 'government.executive_branch', 'fb', exec, '2026-01'), row('y', 'government.executive_branch', 'fb', exec, '2026-01')]);
  w('datasets/wd/source.json', { id: 'wd', publisher: 'Wikidata', short_name: 'Wikidata', dataset: 'L', url: 'u', license_id: 'l', priority: 40 });
  w('datasets/wd/observations.json', [row('x', 'government.leaders', 'wd', { items: [{ label: 'King', text: 'New King' }] }, '2026-12')]);
  const cwd = process.cwd();
  process.chdir(root);
  try {
    const data = await import(`../src/lib/data.js?t=${Date.now()}-2`);
    const x = data.currentValue('x', 'government.executive_branch');
    assert.deepEqual(x.value.items.map((i) => i.label), ['cabinet']);
    assert.match(x.note, /Current leaders \(Wikidata, December 2026\)/);
    assert.equal(data.currentValue('y', 'government.executive_branch').value.items.length, 3, 'no leaders entry: Factbook text kept');
  } finally {
    process.chdir(cwd);
  }
});
