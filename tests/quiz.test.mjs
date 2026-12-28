// World Quiz (/teach/quiz/): a large bank per level, well-formed questions, every answer
// cited, middle school free of military and conflict content, and the PDFs present.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { QUIZ_LEVELS, TOPICS, questionBank, practiceTests, decks, topicsFor, quizPdf, mapCode, photoCode } from '../src/lib/quiz.js';
import { getEntities } from '../src/lib/data.js';

test('each level has a large bank, numbered uniquely, and only grades 6 to 12', () => {
  assert.deepEqual(QUIZ_LEVELS.map((l) => l.id), ['middle', 'high']);
  for (const lv of QUIZ_LEVELS) {
    const bank = questionBank(lv.id);
    assert.ok(bank.length >= 1500, `${lv.id}: ${bank.length} questions`);
    assert.equal(new Set(bank.map((q) => q.number)).size, bank.length);
    for (const t of topicsFor(lv.id)) assert.ok(bank.filter((q) => q.topic === t.id).length >= 30, `${lv.id}/${t.id} has at least 30 questions`);
  }
});

test('every question has four distinct options, one answer and a complete citation', () => {
  for (const lv of QUIZ_LEVELS) {
    for (const q of questionBank(lv.id)) {
      assert.equal(q.options.length, 4, q.id);
      assert.equal(new Set(q.options.map((o) => o.toLowerCase())).size, 4, `${q.id}: distinct options ${q.options}`);
      assert.ok(q.answer >= 0 && q.options[q.answer] === q.answerText, `${q.id}: answer`);
      for (const s of [q.q, q.explain, ...q.options]) assert.doesNotMatch(s, /undefined|NaN|null|\[object|&quot;|<[a-z]/, `${q.id}: ${s}`);
      assert.ok(q.cites.length > 0, `${q.id}: cites`);
      for (const c of q.cites) assert.ok(c.source && c.period && c.license, `${q.id}: citation ${JSON.stringify(c)}`);
    }
  }
});

test('middle school has no military, conflict or weapons content; sensitive topics are high only with a note', () => {
  const words = /\b(war|wars|military|army|armies|conflict|battle|weapon|weapons|soldier|rifle|gun|bomb|killed|deaths|NATO|conscription)\b/i;
  for (const q of questionBank('middle')) {
    assert.ok(!q.sensitive, q.id);
    assert.doesNotMatch([q.q, q.explain, ...q.options].join(' '), words, `${q.number}: ${q.q}`);
    assert.ok(!q.cites.some((c) => /ucdp|conflict|military|war-casualty/.test(c.source_id)), `${q.number}: source`);
  }
  for (const t of TOPICS.filter((x) => x.sensitive)) { assert.deepEqual(t.levels, ['high']); assert.ok(t.teacherNote); }
  for (const q of questionBank('high')) assert.doesNotMatch([q.q, q.explain].join(' '), /\b(war|wars|killed|deaths|casualt\w*|battle)\b/i, `${q.number}`);
});

test('practice tests do not repeat questions and leave out the optional round', () => {
  for (const lv of QUIZ_LEVELS) {
    const tests = practiceTests(lv.id);
    assert.equal(tests.length, lv.tests);
    const all = tests.flatMap((t) => t.questions.map((q) => q.id));
    assert.equal(new Set(all).size, all.length);
    for (const t of tests) {
      assert.equal(t.questions.length, lv.perTest);
      assert.ok(t.questions.every((q) => !q.sensitive), `${lv.id} ${t.slug}`);
    }
    for (const d of decks(lv.id)) assert.ok(d.cards.every((q) => q.open), `${lv.id} ${d.id}: cards are open questions`);
  }
});

test('picture and map files do not give the answer away', () => {
  for (const q of questionBank('high').filter((x) => x.image)) {
    const e = getEntities().find((x) => x.id === q.entity);
    if (q.image.kind !== 'flag') assert.ok(!q.image.src.includes(e.id), `${q.id}: ${q.image.src}`);
    assert.doesNotMatch(q.image.alt, new RegExp(e.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), `${q.id}: alt text`);
    if (q.image.kind === 'photo') assert.ok(fs.existsSync(`public/teach/quiz/photos/${photoCode(q.entity)}.jpg`), `${q.id}: run npm run build:quiz-photos`);
    if (q.image.kind === 'map') assert.ok(fs.existsSync(`public/teach/quiz/map-thumbs/${mapCode(q.entity)}.jpg`), `${q.id}: run npm run build:quiz-photos`);
  }
});

test('a PDF exists for every guide, test, deck and bank', () => {
  for (const lv of QUIZ_LEVELS) {
    const slugs = ['study-guide', 'question-bank', 'all-tests', ...practiceTests(lv.id).map((t) => t.slug), ...decks(lv.id).map((d) => d.slug)];
    for (const s of slugs) {
      const p = `public${quizPdf(lv.id, s)}`;
      assert.ok(fs.existsSync(p), `missing ${p}: run npm run build:quiz-pdfs`);
      assert.ok(fs.statSync(p).size < 24e6, `${p} is under Cloudflare's 25 MB file limit`);
    }
  }
});

test('answers found wrong or arguable in the December 2026 review stay fixed', () => {
  const bank = questionBank('high');
  const q = (id) => bank.find((x) => x.id === id);
  const answers = {
    'cur-bulgaria': 'Euro', 'cur-guyana': 'Guyanese Dollar',
    'gov-georgia': 'parliamentary republic', 'gov-togo': 'parliamentary republic', 'gov-tunisia': 'presidential republic',
    'mtn-sweden': 'Kebnekaise North', 'mtn-antigua-and-barbuda': 'Boggy Peak', 'mtn-luxembourg': 'Kneiff', 'mtn-montenegro': 'Zla Kolata',
    'lang-spain': 'Castilian Spanish', 'lang-slovenia': 'Slovene', 'lang-netherlands': 'Dutch', 'lang-portugal': 'Portuguese', 'lang-united-states': 'English',
  };
  for (const [id, a] of Object.entries(answers)) assert.equal(q(id)?.answerText, a, id);
  // No single right answer: military or transitional rule, disputed peaks, an inactive domain.
  for (const id of ['gov-mali', 'gov-sudan', 'gov-haiti', 'gov-burkina-faso', 'mtn-israel', 'mtn-kosovo', 'mtn-saudi-arabia', 'tld-kosovo', 'tz-china', 'reg-russia', 'reg-taiwan']) assert.equal(q(id), undefined, id);
});

test('a second option is never also right', () => {
  for (const x of questionBank('high')) {
    const has = (o) => x.options.includes(o);
    if (x.id.startsWith('gov-')) assert.ok(!(has('semi-presidential republic') && (has('presidential republic') || has('parliamentary republic')) && !/monarchy|communist/.test(x.answerText)), x.id);
    if (x.id.startsWith('gov-')) assert.ok(!(has('absolute monarchy') && has('constitutional monarchy') && /monarchy/.test(x.answerText)), x.id);
    if (x.id.startsWith('cons-') && x.entity !== 'croatia') assert.ok(!has('Croatia') && !has('Serbia'), x.id);
    if (x.id.startsWith('grp-brics')) assert.ok(!has('Saudi Arabia'), x.id);
    if (/^(infl|gdppc|milx)-/.test(x.id)) assert.match(x.q, /^In 20\d\d, /, x.id);
    if (x.id.startsWith('borx-')) assert.doesNotMatch(x.explain, /\bIts land neighbors/, x.id);
  }
});
