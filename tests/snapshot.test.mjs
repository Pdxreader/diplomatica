import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

test('open snapshot keeps only unconditionally reusable rows, each cited', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'snap-'));
  execFileSync('node', ['scripts/export-snapshot.mjs', out]);
  const rows = fs.readFileSync(path.join(out, 'facts.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const licenses = new Map(JSON.parse(fs.readFileSync('data/licenses.json', 'utf8')).map((l) => [l.id, l]));
  assert.ok(rows.length > 1000);
  assert.ok(rows.every((r) => licenses.get(r.license_id)?.commercial === 'yes'));
  assert.ok(rows.every((r) => r.cite && r.url && r.source));
  assert.ok(!rows.some((r) => r.license_id === 'facts-cited'));
});
