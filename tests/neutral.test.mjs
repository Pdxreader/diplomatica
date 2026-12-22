// Factbook lines written for US readers are reworded in the current-value view only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { currentValue, getEntities } from '../src/lib/data.js';
import { sizePhrase } from '../src/lib/neutral.js';

const timeOf = (id) => currentValue(id, 'government.capital')?.value?.items?.find((i) => i.label === 'time difference')?.text;
const others = getEntities().filter((e) => e.id !== 'united-states');

test('no capital time is given relative to Washington, DC', () => {
  for (const e of others) assert.doesNotMatch(timeOf(e.id) ?? '', /Washington/, e.id);
  assert.equal(timeOf('france'), 'UTC+1 (standard time)');
  assert.equal(timeOf('afghanistan'), 'UTC+4.5');
  assert.equal(timeOf('morocco'), 'UTC+0'); // a checked correction that keeps Factbook text
  assert.match(timeOf('australia'), /^UTC\+10 \(standard time\)/);
});

test('sizes are compared with a country first, and the Factbook comparison is kept', () => {
  const text = currentValue('france', 'geography.area_comparative').value.text;
  assert.match(text, /^(about|slightly) [^;]+; slightly more than four times the size of the US state of Georgia/);
  assert.equal(sizePhrase(100, 100, 'X'), 'about the same size as X');
  assert.equal(sizePhrase(200, 100, 'X'), 'about 2 times the size of X');
  assert.equal(sizePhrase(50, 100, 'X'), 'about 50% of the size of X');
});

test('Gulf of Mexico everywhere but the US page, and the stored record is untouched', () => {
  for (const e of others) for (const k of ['geography.location', 'geography.major_watersheds', 'geography.natural_hazards', 'geography.geography_note', 'geography.area', 'environment.environmental_issues', 'transportation.transportation_note']) {
    assert.doesNotMatch(JSON.stringify(currentValue(e.id, k)?.value ?? ''), /Gulf of America/, `${e.id} ${k}`);
  }
  assert.match(JSON.stringify(currentValue('united-states', 'geography.natural_hazards').value), /Gulf of America/);
  assert.match(fs.readFileSync('datasets/cia-factbook/observations/mexico.json', 'utf8'), /Gulf of America/);
});
