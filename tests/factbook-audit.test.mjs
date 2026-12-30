// The audit of the CIA World Factbook's final edition: every listed line must quote the
// Factbook, carry an official source, and no longer match what this site shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/lib/factbook-audit.js';
import { guideStrings, GUIDE_LANGS } from '../src/i18n/guides.js';
import { currentValue } from '../src/lib/data.js';

const F = A.auditFindings();
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('every finding quotes the final edition and names an official source', () => {
  assert.equal(new Set(F.map((f) => f.id)).size, F.length, 'ids are unique');
  for (const f of F) {
    assert.ok(f.entity, f.id);
    assert.ok(f.full, `${f.id}: no such line in the Factbook`);
    assert.ok(f.full.includes(f.said), `${f.id}: quote not in the Factbook text`);
    assert.match(f.url, /^https:\/\/[^\s]+$/, f.id);
    assert.doesNotMatch(f.url, /wikipedia|imf\.org|ipu\.org/, `${f.id}: source we can't publish or that isn't official`);
    assert.ok(f.source.length > 5, f.id);
    assert.ok(!f.since || (f.since >= '1985' && f.since <= '2025'), f.id);
    if (f.correct.t === 'date') assert.ok((f.correct.to ?? f.correct.from) < A.AUDIT_CUTOFF, `${f.id}: too close to the closing date`);
  }
});

test('the site itself no longer shows the wrong line', () => {
  for (const f of F) {
    const it = currentValue(f.place, f.field)?.value?.items?.find((i) => i.label === f.line);
    if (it) assert.notEqual(strip(it.text), f.full, `${f.id}: the country page still shows the Factbook's text`);
  }
});

test('every language can write every finding, and no text has a hole in it', () => {
  for (const l of GUIDE_LANGS) {
    const E = guideStrings(l).errors, x = A.auditNumbers(l);
    for (const f of F) {
      assert.ok(E.lines[f.line], `${l}: no name for ${f.line}`);
      if (A.bodyOf(f.field)) assert.ok(E.bodies[A.bodyOf(f.field)]);
      const t = A.correctText(l, f.correct, E.correct);
      assert.ok(t && !/undefined|NaN|null/.test(t), `${l} ${f.id}: ${t}`);
    }
    const all = [E.lede(x), E.imageAlt(x), ...E.qa.map(([, a]) => a(x)), ...E.citizenship(x), ...E.elections(x), E.next(x), E.seats(x), E.debt(x), E.good(x), E.listH(x), ...E.method(x), E.pitch(x)];
    for (const t of all) assert.doesNotMatch(t, /undefined|NaN|null|—/, `${l}: ${t}`);
  }
});

test('what the page says in prose still matches the data', () => {
  const by = Object.fromEntries(F.map((f) => [`${f.place} ${f.field.split('.')[1]} ${f.line}`, f]));
  assert.equal(by['cote-divoire executive_branch most recent election date'].said, 'October 2030');
  assert.equal(by['malawi executive_branch most recent election date'].said, 'September 2030');
  assert.deepEqual([...new Set(A.ruleAges().slice(0, 3).map((r) => r.f.place))], ['bhutan', 'malta'], 'chart order in the alt text');
  const d = Object.fromEntries(A.debtYears().rows.map((r) => [r.entity.id, r.year]));
  assert.deepEqual([d.china, d.germany, d['saudi-arabia']], [2017, 2017, 2016]);
  assert.ok(A.recent().population > 90 && A.recent().gdp > 80, 'headline statistics were mostly recent');
  for (const r of A.seatSums()) assert.ok(r.sum > r.size);
  // Newer vote 9 to 18 months before closing.
  for (const p of ['bermuda', 'cayman-islands', 'curacao', 'greenland', 'guam', 'montserrat', 'puerto-rico', 'sint-maarten']) {
    const f = F.find((x) => x.place === p && x.correct.t === 'date');
    const months = (Date.parse(A.AUDIT_CLOSED) - Date.parse(f.correct.from)) / (30.44 * 864e5);
    assert.ok(months >= 9 && months <= 18, `${p}: ${months}`);
  }
  assert.equal(A.lastDay('postponed indefinitely'), null);
  assert.equal(A.lastDay('November 2024'), '2024-11-30');
});

test('the CSV has one row per finding, and the counts agree', () => {
  assert.equal(A.auditCsv().trim().split('\n').length, F.length + 1);
  const c = A.auditCounts();
  assert.equal(c.citizenship + c.elections + c.other, c.total);
  assert.equal(A.auditJson().findings.length, c.total);
  const r = A.RECHECK;
  assert.equal(r.confirmed + r.partly + r.fixed + r.wikipedia + r.unconfirmed, r.checked);
});
