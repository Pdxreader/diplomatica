// Guards for the published heads of state and government. See scripts/check-leaders.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gate } from '../scripts/refresh/wikidata-leaders.mjs';
import { checkPublished, checkRemovals, namesByRole } from '../scripts/check-leaders.mjs';
import { currentValue } from '../src/lib/data.js';
import { sameLeaders } from '../scripts/lib/leader-rows.mjs';

// Leaders who must be on the live pages. When one of them really leaves office,
// update this list in the same PR that approves the successor.
const KNOWN = {
  hungary: { hos: 'András Baka', hog: 'Péter Magyar' },
  italy: { hos: 'Sergio Mattarella', hog: 'Giorgia Meloni' },
  'united-kingdom': { hos: 'Charles III', hog: 'Andy Burnham' },
  germany: { hos: 'Frank-Walter Steinmeier', hog: 'Friedrich Merz' },
  france: { hos: 'Emmanuel Macron', hog: 'Sébastien Lecornu' },
  japan: { hos: 'Naruhito', hog: 'Sanae Takaichi' },
  india: { hos: 'Droupadi Murmu', hog: 'Narendra Modi' },
  canada: { hos: 'Charles III', hog: 'Mark Carney' },
};

test('Known current leaders are on the live pages', () => {
  for (const [entityId, roles] of Object.entries(KNOWN)) {
    const row = currentValue(entityId, 'government.leaders');
    assert.ok(row, `${entityId} has a current leaders value`);
    assert.equal(row.source_id, 'wikidata-leaders', `${entityId} leaders come from the checked Wikidata dataset`);
    const names = namesByRole(row);
    for (const [role, name] of Object.entries(roles)) assert.equal(names.get(role), name, `${entityId} ${role}`);
  }
});

const published = (hos, hog) => ({
  entity_id: 'hungary', field_key: 'government.leaders',
  value: { items: [{ label: 'President of Hungary (head of state)', text: `${hos}, since 19 August 2026` }, { label: 'Prime Minister of Hungary (head of government)', text: `${hog}, since 9 May 2026` }] },
});
const c = (role, person, name) => ({ entity_id: 'hungary', role, person, name, office: role === 'hos' ? 'President of Hungary' : 'Prime Minister of Hungary', start: '2026-05-09', country: 'Q28', via: 'office' });
const approved = [{ entity_id: 'hungary', role: 'hos', person: 'Q1', name: 'András Baka' }, { entity_id: 'hungary', role: 'hog', person: 'Q2', name: 'Péter Magyar' }];
const noFactbook = () => ({});

test('Refresh keeps a checked leader when Wikidata stops returning the role (Hungary, 19 Dec 2026)', () => {
  const previous = new Map([['hungary', published('András Baka', 'Péter Magyar')]]);
  const { rows, review } = gate([c('hos', 'Q1', 'András Baka')], approved, noFactbook, [], previous);
  assert.equal(rows.get('hungary')[0], previous.get('hungary'));
  assert.equal(review.length, 1);
  assert.equal(review[0].role, 'hog');
  assert.match(review[0].reason, /returned nobody/);
  // Without a previous row nothing is invented.
  assert.equal(gate([c('hos', 'Q1', 'András Baka')], approved, noFactbook).rows.get('hungary')[0].value.items.length, 1);
});

test('Refresh keeps the last published leaders while a new name waits for review', () => {
  const previous = new Map([['hungary', published('András Baka', 'Péter Magyar')]]);
  const { rows, review } = gate([c('hos', 'Q1', 'András Baka'), c('hog', 'Q9', 'Vandal Name')], approved, noFactbook, [], previous);
  assert.equal(rows.get('hungary')[0], previous.get('hungary'));
  assert.deepEqual(review.map((r) => r.name), ['Vandal Name']);
  // A country Wikidata returns nothing for keeps its row too.
  assert.equal(gate([], approved, noFactbook, [], previous).rows.get('hungary')[0], previous.get('hungary'));
  // An approved change still goes through.
  const ok = gate([c('hos', 'Q1', 'András Baka'), c('hog', 'Q3', 'New Premier')], [...approved, { entity_id: 'hungary', role: 'hog', person: 'Q3' }], noFactbook, [], previous);
  assert.equal(ok.rows.get('hungary')[0].value.items[1].text, 'New Premier, since 9 May 2026');
});

test('A vandalised Wikidata label does not rename an approved leader (Nepal, 23 Dec 2026)', () => {
  const { rows, review } = gate([c('hos', 'Q1', 'András Baka'), c('hog', 'Q2', 'Vandal Name')], approved, noFactbook);
  assert.equal(rows.get('hungary')[0].value.items[1].text, 'Péter Magyar, since 9 May 2026');
  assert.deepEqual(review, []);
  assert.deepEqual(checkPublished(new Map([['hungary', rows.get('hungary')[0]]]), { approved, factbookText: noFactbook }), []);
});

test('Same person found without an office title keeps the published title', () => {
  const previous = new Map([['hungary', published('András Baka', 'Péter Magyar')]]);
  const { rows } = gate([c('hos', 'Q1', 'András Baka'), { ...c('hog', 'Q2', 'Péter Magyar'), office: null, via: 'direct' }], approved, noFactbook, [], previous);
  assert.equal(rows.get('hungary')[0].value.items[1].label, 'Prime Minister of Hungary (head of government)');
  // A different person gets the plain label.
  const other = gate([c('hos', 'Q1', 'András Baka'), { ...c('hog', 'Q3', 'New Premier'), office: null }], [...approved, { entity_id: 'hungary', role: 'hog', person: 'Q3' }], noFactbook, [], previous);
  assert.equal(other.rows.get('hungary')[0].value.items[1].label, 'Head of government');
});

test('Leader check: unlisted names and dropped roles fail', () => {
  const ok = new Map([['hungary', published('András Baka', 'Péter Magyar')]]);
  assert.deepEqual(checkPublished(ok, { approved, factbookText: noFactbook }), []);
  assert.deepEqual(checkPublished(ok, { approved: [], factbookText: () => ({ hos: 'president andras baka', hog: 'prime minister peter magyar' }) }), []);
  const bad = new Map([['hungary', published('András Baka', 'Someone Else')]]);
  assert.match(checkPublished(bad, { approved, factbookText: noFactbook })[0], /hungary hog: "Someone Else"/);

  const dropped = new Map([['hungary', { ...ok.get('hungary'), value: { items: [ok.get('hungary').value.items[0]] } }]]);
  assert.match(checkRemovals(ok, dropped)[0], /hungary hog: "Péter Magyar" was published/);
  assert.equal(checkRemovals(ok, new Map()).length, 2);
  assert.deepEqual(checkRemovals(ok, dropped, [{ entity_id: 'hungary', role: 'hog' }]), []);
  // A combined label counts for both roles.
  const combined = new Map([['brazil', { value: { items: [{ label: 'President of Brazil (head of state and government)', text: 'Lula, since 1 January 2023' }] } }]]);
  assert.deepEqual([...namesByRole(combined.get('brazil')).keys()].sort(), ['hog', 'hos']);
});

test('A reworded title is not logged as a change of leader; a new person is', () => {
  const row = (label, text) => ({ value: { items: [{ label, text }] } });
  const old = row('President of Nauru (head of state)', 'David Adeang, since 30 October 2023');
  assert.ok(sameLeaders(old, row('President of Naoero (head of state)', 'David Adeang, since 30 October 2023')));
  assert.ok(!sameLeaders(old, row('President of Naoero (head of state)', 'Someone Else, since 1 January 2027')));
  assert.ok(!sameLeaders(old, null));
});
