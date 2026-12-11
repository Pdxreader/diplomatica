// Sanctions by country: the hand-compiled programme list stays valid and in sync with
// its dataset, and the section stays in the security area.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getEntities, isSecurityKey } from '../src/lib/data.js';
import { regimes, placeSanctions, sanctionsPages } from '../src/lib/sanctions.js';
import { buildRows } from '../scripts/build-sanctions.mjs';
import { countryId } from '../scripts/refresh/sanctions-lists.mjs';

test('every programme has an id, an official URL and known targets', () => {
  const ids = new Set(getEntities().map((e) => e.id));
  const seen = new Set();
  for (const r of regimes()) {
    assert.ok(!seen.has(r.id), `duplicate ${r.id}`); seen.add(r.id);
    assert.ok(['us', 'uk', 'un'].includes(r.authority), r.id);
    assert.match(r.url, /^https:\/\/(ofac\.treasury\.gov|www\.gov\.uk|main\.un\.org)\//, r.id);
    for (const t of r.targets) assert.ok(ids.has(t), `${r.id}: unknown target ${t}`);
  }
});

test('datasets/sanctions-regimes matches data/sanctions-regimes.json (run npm run build:sanctions)', () => {
  for (const [id, rows] of buildRows()) {
    const file = `datasets/sanctions-regimes/observations/${id}.json`;
    assert.ok(fs.existsSync(file), file);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), JSON.parse(JSON.stringify(rows)), id);
  }
  assert.equal(fs.readdirSync('datasets/sanctions-regimes/observations').length, buildRows().size);
});

test('known programmes are mapped', () => {
  const ir = placeSanctions('iran');
  assert.ok(ir.un.length >= 1 && ir.uk.length >= 2 && ir.us.length >= 2);
  assert.ok(placeSanctions('north-korea').un.some((r) => r.id === 'un-1718'));
  assert.ok(sanctionsPages().length >= 25);
  assert.equal(placeSanctions('iceland')?.count ?? 0, 0);
});

test('sanctions fields are security fields', () => {
  for (const k of ['sanctions.country_programs', 'sanctions.un_regimes', 'sanctions.uk_regimes', 'sanctions.us_programs']) assert.ok(isSecurityKey(k), k);
});

test('list country names map to places', () => {
  assert.equal(countryId('Korea, North'), 'north-korea');
  assert.equal(countryId('Congo, Democratic Republic of the'), 'democratic-republic-of-the-congo');
  assert.equal(countryId('Bahamas, The'), 'the-bahamas');
  assert.equal(countryId("Côte d'Ivoire"), 'cote-divoire');
  assert.equal(countryId('Russia'), 'russia');
  assert.equal(countryId('United Arab Emirates'), 'united-arab-emirates');
  assert.equal(countryId('-0-'), undefined);
});
