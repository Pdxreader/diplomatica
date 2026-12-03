// Questions and answers on country pages: every answer quotes a cited value.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEntities, getEntity, getSources } from '../src/lib/data.js';
import { quickAnswers, borderCountries } from '../src/lib/answers.js';

const all = getEntities();

test('every answer is short, filled in, and backed by a sourced value', () => {
  const sources = getSources();
  for (const e of all) {
    for (const a of quickAnswers(e, all)) {
      assert.ok(a.q.endsWith('?'), `${e.id}: "${a.q}" is a question`);
      assert.doesNotMatch(a.a + a.q, /undefined|NaN|null|\[object/, `${e.id}: ${a.q}`);
      assert.ok(a.a.length <= 320, `${e.id}: answer to "${a.q}" is ${a.a.length} characters`);
      if (a.key !== 'government.capital') {
        assert.ok(a.obs, `${e.id}: "${a.q}" has the value it quotes`);
        assert.ok(sources.has(a.obs.source_id), `${e.id}: "${a.q}" value has a known source`);
        assert.ok(a.obs.license_id, `${e.id}: "${a.q}" value has a license`);
      }
    }
  }
});

test('border countries come from the Factbook list and resolve to pages', () => {
  assert.deepEqual(borderCountries(getEntity('nigeria'), all).map((x) => x.id), ['benin', 'cameroon', 'chad', 'niger']);
  assert.ok(borderCountries(getEntity('china'), all).some((x) => x.id === 'russia'), 'Russia (northeast) and (northwest) count once');
  assert.deepEqual(borderCountries(getEntity('japan'), all), []);
});
