import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportable } from '../scripts/lib/export.mjs';

test('bulk export keeps only commercial "yes" rows', () => {
  const licenses = new Map([
    ['pd', { id: 'pd', commercial: 'yes' }],
    ['vdem', { id: 'vdem', commercial: 'share_alike' }],
    ['imf', { id: 'imf', commercial: 'ask' }],
  ]);
  const rows = [{ license_id: 'pd' }, { license_id: 'vdem' }, { license_id: 'imf' }, { license_id: 'unknown' }, {}];
  const { kept, refused } = exportable(rows, licenses);
  assert.deepEqual(kept, [{ license_id: 'pd' }]);
  assert.deepEqual(refused, { vdem: 1, imf: 1, unknown: 1, missing: 1 });
});

test('paid files refuse every non-CC BY refresh license, using the real license table', async () => {
  const fs = await import('node:fs');
  const licenses = new Map(JSON.parse(fs.readFileSync(new URL('../data/licenses.json', import.meta.url))).map((l) => [l.id, l]));
  const rows = ['cc-by-4.0', 'cc-by-3.0-igo', 'wdi-third-party', 'cc0-community', 'facts-cited'].map((license_id) => ({ license_id }));
  const { kept, refused } = exportable(rows, licenses);
  assert.deepEqual(kept.map((r) => r.license_id), ['cc-by-4.0', 'cc-by-3.0-igo']);
  assert.deepEqual(Object.keys(refused).sort(), ['cc0-community', 'facts-cited', 'wdi-third-party']);
});
