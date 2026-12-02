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
