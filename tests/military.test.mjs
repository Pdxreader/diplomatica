// Military spending, conscription and group membership data (scripts/lib/military.mjs,
// scripts/lib/conscription.mjs, scripts/refresh/wikidata-groups.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { expenditurePct } from '../scripts/lib/military.mjs';
import { CONSCRIPTION, CONSCRIPTION_LABEL } from '../scripts/lib/conscription.mjs';
import { membersFrom, gateGroups } from '../scripts/refresh/wikidata-groups.mjs';

const entities = JSON.parse(fs.readFileSync('data/entities.json', 'utf8'));
const ids = new Set(entities.map((e) => e.id));

test('military spending: reads "% of GDP (year)" and skips prose', () => {
  assert.deepEqual(expenditurePct('2.1% of GDP (2025 est.)'), { value: 2.1, year: '2025', estimate: true });
  assert.deepEqual(expenditurePct('1% of GDP (2024)'), { value: 1, year: '2024', estimate: false });
  assert.equal(expenditurePct('not available'), null);
  assert.equal(expenditurePct('defense spending is a regime priority'), null);
});

test('conscription table: real entity ids, known codes, sane months', () => {
  for (const [id, [code, months]] of Object.entries(CONSCRIPTION)) {
    assert.ok(ids.has(id), `unknown entity ${id}`);
    assert.ok(CONSCRIPTION_LABEL[code], `bad code ${code} for ${id}`);
    if (months != null) {
      assert.ok(code === 'C' || code === 'S', `${id}: months only for compulsory or selective service`);
      assert.ok(months > 0 && months <= 60, `${id}: ${months} months`);
    }
  }
});

test('groups: full members only, earliest start, P463 before P527', () => {
  const iso = (e) => entities.find((x) => x.id === e).iso3;
  const b = (id, via, start, role) => ({ iso3: { value: iso(id) }, via: { value: via }, ...(start ? { start: { value: `${start}T00:00:00Z` } } : {}), ...(role ? { roleLabel: { value: role } } : {}) });
  const got = membersFrom([
    b('france', 'P463', '1949-08-24'), b('france', 'P463', '1966-03-07'),
    b('sweden', 'P463', '2024-03-07'),
    b('ukraine', 'P463', null, 'partner'),
    b('japan', 'P527', null),
  ]);
  assert.deepEqual(got, [{ id: 'france', start: '1949-08-24' }, { id: 'sweden', start: '2024-03-07' }]);
});

test('groups gate: publish on matching count, apply checked corrections, else keep old and review', () => {
  const list = [
    { slug: 'a', expected: 2 },
    { slug: 'b', expected: 1, left: [{ id: 'iraq' }] },
    { slug: 'c', expected: 3 },
  ];
  const cand = {
    a: [{ id: 'france', start: null }, { id: 'spain', start: null }],
    b: [{ id: 'iraq', start: null }, { id: 'iran', start: null }],
    c: [{ id: 'chad', start: null }],
  };
  const published = new Map([['c', [{ id: 'chad', start: null }, { id: 'mali', start: null }, { id: 'niger', start: null }]]]);
  const { final, review } = gateGroups(cand, published, list);
  assert.deepEqual(final.get('a').map((m) => m.id), ['france', 'spain']);
  assert.deepEqual(final.get('b').map((m) => m.id), ['iran']);
  assert.equal(final.get('c').length, 3);
  assert.deepEqual(review.map((r) => r.group), ['c']);
  assert.deepEqual(review[0].dropped_since_published, ['mali', 'niger']);
});

test('groups config: unique slugs, a count for each', () => {
  const groups = JSON.parse(fs.readFileSync('data/groups.json', 'utf8'));
  assert.equal(new Set(groups.map((g) => g.slug)).size, groups.length);
  for (const g of groups) {
    assert.ok(Number.isInteger(g.expected) && g.expected > 0, g.slug);
    for (const x of [...(g.left ?? []), ...(g.joined ?? [])]) assert.ok(ids.has(x.id) && x.evidence, `${g.slug}: ${x.id}`);
  }
});
