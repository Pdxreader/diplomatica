import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { latestPeriod, EVENT_FIELDS } from '../scripts/lib/period.mjs';

test('the period is the year of the data, not a year mentioned in the text', () => {
  const p = (node, key = 'people.x') => latestPeriod(node, key);
  assert.equal(p('5.5% (2016)'), '2016');
  assert.equal(p({ total: { text: '27.9 million (2023 est.)' }, male: { text: '13 million (2024 est.)' } }), '2024');
  assert.equal(p('66.5 (mid-2021 est.)'), '2021');
  assert.equal(p({ 'Public debt 2013': { text: '32% of GDP' } }), '2013');
  assert.equal(p('chaired by Dr. X (as of Jan 2025)'), '2025');
  // Events: ranges, terms of office, founding years.
  for (const s of ['the Tuareg uprising (1916-1917)', 'President X (since 2 May 2023)', 'Family Court (established in 2004)', 'Constitution Order (Bermuda Constitution Order 1968)', 'next election (2029)']) assert.equal(p(s), null, s);
  assert.equal(p('Independence Day, 28 November (1912)', 'government.national_holiday'), null);
  assert.equal(p('invaded by Italy (1940)', 'intro.background'), null);
  assert.equal(p('poverty line (2019 est.)', 'intro.background'), '2019');
});

test('Factbook background, holidays and officials carry no event year as their period', () => {
  const dir = path.join(process.cwd(), 'datasets/cia-factbook/observations');
  const keys = new Set(['government.diplomats_in_us', 'government.diplomats_from_us', ...EVENT_FIELDS]);
  for (const f of fs.readdirSync(dir)) for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
    if (keys.has(r.field_key) && r.period) assert.match(JSON.stringify(r.value), new RegExp(`${r.period}\\s*est`), `${r.entity_id} ${r.field_key} ${r.period}`);
  }
});
