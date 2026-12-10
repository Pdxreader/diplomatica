// Free classroom lessons (/teach/): complete, age-appropriate, and every answer-key
// figure carries a source, a license and a period.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LESSONS, LEVELS, lessonsByLevel, answerKey, pdfPath, packPath } from '../src/lib/lessons.js';
import { getEntity, getSources } from '../src/lib/data.js';

test('three to five lessons for each school level, with unique slugs', () => {
  for (const lv of LEVELS) {
    const n = lessonsByLevel(lv.id).length;
    assert.ok(n >= 3 && n <= 5, `${lv.id} has ${n} lessons`);
  }
  assert.equal(new Set(LESSONS.map((l) => l.slug)).size, LESSONS.length);
});

test('every lesson has a guide, standards, a worksheet and matching answers', () => {
  for (const l of LESSONS) {
    for (const k of ['title', 'question', 'summary', 'uk', 'ib', 'assess', 'extension']) assert.ok(l[k], `${l.slug}: ${k}`);
    assert.ok(l.objectives.length >= 2, `${l.slug}: objectives`);
    assert.ok(l.c3.length >= 2 && l.c3.every(([code]) => /^D\d(\.[A-Z][a-z]{2})?\.\d+\.(K-2|3-5|6-8|9-12)$/.test(code)), `${l.slug}: C3 codes`);
    assert.equal(l.steps.reduce((s, [, m]) => s + m, 0), l.minutes, `${l.slug}: step minutes add up to the lesson length`);
    assert.equal(l.answers.length, l.worksheet.length, `${l.slug}: one answer per worksheet item`);
    for (const [href] of l.pages) assert.match(href, /^\/[a-z0-9./_-]*\/$/, `${l.slug}: page link ${href}`);
  }
});

test('nothing is pitched below grade 3', () => {
  const elem = LEVELS.find((l) => l.id === 'elementary');
  assert.match(elem.grades, /^Grades 3 /);
  for (const l of LESSONS) assert.ok(!l.c3.some(([code]) => code.endsWith('.K-2')), `${l.slug}: no K-2 standards`);
  for (const l of LESSONS) assert.doesNotMatch(l.uk, /KS1|Key Stage 1/, `${l.slug}: no KS1 fit`);
});

test('younger levels get more writing room', () => {
  const scale = Object.fromEntries(LEVELS.map((l) => [l.id, l.lineScale]));
  assert.ok(scale.elementary > scale.middle && scale.middle > scale.high && scale.high >= 1);
});

test('elementary and middle lessons leave out military, conflict and risk content', () => {
  const sensitive = /^(military|conflict|governance)\./;
  for (const l of LESSONS.filter((x) => x.level !== 'high')) {
    assert.ok(!l.sensitive, l.slug);
    assert.ok(!l.table.cols.some((c) => sensitive.test(c.key ?? '') || ['nato', 'csto', 'aukus', 'five-eyes'].includes(c.group)), `${l.slug}: table columns`);
    assert.ok(!l.pages.some(([href]) => /military|conflict|risk|nato|rank\/(military|conflict|governance)/.test(href)), `${l.slug}: pages`);
  }
  for (const l of LESSONS.filter((x) => x.sensitive)) assert.ok(l.teacherNote, `${l.slug}: sensitive lessons carry a teacher note`);
});

test('answer keys cite a source, license and period for every figure', () => {
  const sources = getSources();
  for (const l of LESSONS) {
    for (const id of l.table.rows) assert.ok(getEntity(id), `${l.slug}: unknown country ${id}`);
    const key = answerKey(l);
    for (const r of key.rows) {
      for (const c of r.cells) {
        assert.doesNotMatch(c.text, /undefined|NaN|null|\[object/, `${l.slug}/${r.entity.id}: ${c.text}`);
        if (c.missing) continue;
        assert.ok(c.ref && c.obs, `${l.slug}/${r.entity.id}: "${c.text}" has a reference`);
        assert.ok(sources.has(c.obs.source_id) && c.obs.license_id, `${l.slug}/${r.entity.id}: source and license`);
      }
      assert.ok(r.cells.filter((c) => c.missing).length < r.cells.length, `${l.slug}/${r.entity.id}: some data`);
    }
    for (const ref of key.refs) assert.ok(ref.source && ref.license && ref.period, `${l.slug}: reference ${ref.n} is complete`);
  }
});

test('a PDF exists for every lesson and level', () => {
  for (const l of LESSONS) assert.ok(fs.existsSync(`public${pdfPath(l)}`), `missing ${pdfPath(l)}: run npm run build:lesson-pdfs`);
  for (const lv of LEVELS) assert.ok(fs.existsSync(`public${packPath(lv)}`), `missing ${packPath(lv)}`);
});
