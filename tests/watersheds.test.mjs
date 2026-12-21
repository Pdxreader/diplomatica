// Shared North American basins: each country's own part is stated, and the parts add up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { currentValue } from '../src/lib/data.js';
import { valueBlocks } from '../src/lib/display.js';

const KEY = 'geography.major_watersheds';
const text = (id) => currentValue(id, KEY).value.items.map((i) => i.text).join(', ');
const area = (id, river) => {
  const m = text(id).match(new RegExp(`${river}[^(]*\\(([\\d,]+) sq km in (?:Canada|the US)[^)]*?([\\d,]+) sq km in total`));
  assert.ok(m, `${river} on ${id}`);
  return m.slice(1).map((s) => Number(s.replace(/,/g, '')));
};

test('Canada lists the Saint Lawrence first in the Atlantic and the Mississippi apart from it', () => {
  const items = currentValue('canada', KEY).value.items;
  assert.match(items.find((i) => i.label === 'Atlantic Ocean drainage').text, /^Saint Lawrence.*8\.4%/);
  assert.match(items.at(-1).text, /^Mississippi.*0\.3%/);
});

test('Canadian and US parts of shared basins add up to the total', () => {
  for (const river of ['Saint Lawrence', 'Yukon', 'Columbia', 'Mississippi']) {
    const [ca, total] = area('canada', river);
    const [us, usTotal] = area('united-states', river);
    assert.equal(total, usTotal, river);
    assert.equal(ca + us, total, river);
  }
});

test('watersheds with three or more basins show as a list', () => {
  const dl = valueBlocks(KEY, currentValue('china', KEY).value).find((b) => b.type === 'dl');
  assert.equal(dl.items.find((i) => /^Indian/.test(i.label)).blocks[0].items.length, 5);
});
