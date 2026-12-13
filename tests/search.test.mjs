// Site search: every language has the same strings, and the matcher finds countries,
// key figures, leaders, pages and airport codes (src/lib/search-engine.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { searchStrings, SEARCH_LANGS } from '../src/i18n/search.js';
import { translatedLangs } from '../src/i18n/strings/index.js';
import { prepare, search, norm } from '../src/lib/search-engine.js';

const shape = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? shape(v, `${p}${k}.`) : [`${p}${k}`])).sort();

test('search strings exist in every language with the same keys', () => {
  assert.deepEqual(SEARCH_LANGS.filter((l) => l !== 'en').sort(), translatedLangs().sort());
  const ref = shape(searchStrings('en'));
  for (const l of SEARCH_LANGS) assert.deepEqual(shape(searchStrings(l)), ref, l);
});

// A small index in the shape scripts/build-search-index.mjs writes.
const index = {
  v: 1, lang: 'en',
  words: { leaders: searchStrings('en').leaderWords, facts: searchStrings('en').factWords },
  labels: { 'people.population': 'Population', 'government.capital': 'Capital', 'derived.population_density': 'Population density' },
  meta: ['2025 · World Bank · CC BY 4.0', '2026-12 · Wikidata · CC0'],
  countries: [
    ['japan', 'Japan', '/country/japan/', '🇯🇵', 'East and Southeast Asia', 'JP|JPN|Tokyo',
      [['people.population', '123,366,734', 0], ['government.capital', 'Tokyo', 0], ['derived.population_density', '326 per sq km', 0]],
      [['Prime Minister', 'Sanae Takaichi']], 1, 1],
    ['france', 'France', '/country/france/', '🇫🇷', 'Europe', 'FR|FRA|Paris', [], [['President', 'Emmanuel Macron']], 1, 1],
    ['cote-d-ivoire', "Côte d'Ivoire", '/country/cote-d-ivoire/', '🇨🇮', 'Africa', 'CI|CIV', [], [], -1, 1],
  ],
  pages: [
    ['f', 'Countries Ranked by Population', '/rank/people.population/', 'Population by Country', 0],
    ['m', 'Euro (EUR)', '/currencies/eur/', 'Euro (EUR): Exchange Rate', 0],
    ['h', 'Japan Public Holidays 2027', '/holidays/japan/2027/', '', 0],
    ['s', 'Japan: Military, Conflict and Security', '/country/japan/security/', '', 0],
  ],
};
const airports = { airports: [['LHR', 'EGLL', 'London Heathrow Airport', 'London', 'united-kingdom', 1]] };
const db = prepare(index, airports);

test('a country plus a fact answers with the cited figure', () => {
  for (const q of ['japan population', 'Population of Japan', 'JAPAN  population?']) {
    const r = search(db, q);
    assert.equal(r.answer?.country.id, 'japan', q);
    assert.equal(r.answer.focus?.key, 'people.population', q);
    assert.match(r.answer.focus.meta, /World Bank · CC BY 4.0/);
    assert.equal(r.answer.focus.url, '/country/japan/#people.population');
  }
  assert.equal(search(db, 'japan population density').answer.focus.key, 'derived.population_density');
});

test('leader questions, accents and codes', () => {
  const r = search(db, 'who leads france');
  assert.equal(r.answer.country.id, 'france');
  assert.ok(r.answer.asksLeaders && r.answer.leaders[0].who === 'Emmanuel Macron');
  assert.equal(search(db, 'cote divoire').answer?.country.id, 'cote-d-ivoire');
  assert.equal(search(db, 'jpn').answer?.country.id, 'japan');
  const eur = search(db, 'eur');
  assert.equal(eur.groups[0].items[0].url, '/currencies/eur/');
  const lhr = search(db, 'lhr');
  assert.equal(lhr.groups[0].items[0].url, '/airports/united-kingdom/#lhr');
});

test('pages match by words; security pages only when asked for', () => {
  const urls = (q) => search(db, q).groups.flatMap((g) => g.items.map((i) => i.url));
  assert.ok(urls('japan holidays').includes('/holidays/japan/2027/'));
  assert.ok(!urls('japan').includes('/country/japan/security/'));
  assert.ok(urls('japan military').includes('/country/japan/security/'));
  assert.deepEqual(search(db, 'zzzz').groups, []);
  assert.equal(norm("Côte d’Ivoire"), 'cote divoire');
});
