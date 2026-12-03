// Display rules: list-type text renders as lists, shares as share bars, notes as numbered lists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valueBlocks, valueList, splitTop } from '../src/lib/display.js';

test('splits list text at top-level separators only', () => {
  assert.deepEqual(splitTop('A (x, y), B, C', ','), ['A (x, y)', 'B', 'C']);
});

test('list fields become lists, with the data year kept as a note', () => {
  const b = valueBlocks('geography.natural_resources', { text: 'coal, copper, lead, timber (2023 est.)' });
  assert.equal(b[0].type, 'ul');
  assert.deepEqual(b[0].items, ['Coal', 'Copper', 'Lead', 'Timber']);
  assert.match(b[1].html, /2023 est/);
});

test('urban areas keep "WASHINGTON, D.C." as one item', () => {
  const b = valueBlocks('people.major_urban_areas_population', { text: '18.9 million New York, 8.9 million Chicago, 5.5 million WASHINGTON, D.C. (capital) (2023)' });
  assert.equal(b[0].items.length, 3);
  assert.match(b[0].items[2], /WASHINGTON, D\.C\./);
});

test('share fields become share bars and an API list', () => {
  const v = { text: 'Protestant 46.5%, Roman Catholic 20.8%, other 1.8% (2014 est.)' };
  assert.equal(valueBlocks('people.religions', v)[0].type, 'shares');
  assert.deepEqual(valueList('people.religions', v)[0], { name: 'Protestant', percent: 46.5 });
});

test('numbered Factbook notes become an ordered list; plain prose stays paragraphs', () => {
  const b = valueBlocks('geography.geography_note', { text: '<strong>note 1:</strong> first<br><br><strong>note 2:</strong> second' });
  assert.deepEqual(b, [{ type: 'ol', items: ['First', 'Second'] }]);
  assert.equal(valueBlocks('intro.background', { text: 'One. Two.' })[0].type, 'p');
});

test('short or unsplittable text is left as a paragraph', () => {
  assert.equal(valueBlocks('government.dependent_areas', { text: 'none' })[0].type, 'p');
});
