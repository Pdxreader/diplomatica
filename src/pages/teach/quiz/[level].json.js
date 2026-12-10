// The World Quiz question bank as JSON, for the on-screen practice quiz and for reuse.
// Questions are CC BY 4.0 (credit "Diplomatica World Quiz, diplomatica.io"); each one
// lists the sources and licenses of the facts it rests on.
import { QUIZ_LEVELS, QUIZ_NAME, QUIZ_DATE, bankJson, topicsFor } from '../../../lib/quiz.js';
import { SITE } from '../../../lib/data.js';
import { LESSON_LICENSE } from '../../../lib/lessons.js';

export function getStaticPaths() {
  return QUIZ_LEVELS.map((l) => ({ params: { level: l.id }, props: { lv: l } }));
}

export function GET({ props: { lv } }) {
  const questions = bankJson(lv.id);
  const body = {
    name: `${QUIZ_NAME}: ${lv.label.toLowerCase()} question bank`,
    level: lv.id, grades: lv.grades, generated: QUIZ_DATE, count: questions.length,
    license: LESSON_LICENSE.url, credit: `${QUIZ_NAME}, Diplomatica Factbook, ${SITE}/teach/quiz/`,
    note: 'Question text is CC BY 4.0. Facts keep their own source licenses, listed per question. answer is the 0-based index of the correct option.',
    topics: topicsFor(lv.id).map((t) => ({ id: t.id, name: t.name, optional: t.sensitive || undefined })),
    questions,
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
}
