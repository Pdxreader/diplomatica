// Site search: matching and ranking over the index that scripts/build-search-index.mjs
// writes (dist/search/{lang}.json). Plain JavaScript with no dependencies, so the
// browser and the tests (tests/search.test.mjs) run the same code.
//
// A query returns:
//   answer: a country card when the query names a country, with the key figure or the
//           leaders it asks about ("Japan population", "who leads France"), each with
//           its period, source and license from the index;
//   groups: results grouped by kind (countries, facts and rankings, currencies...).

// Lower case, accents removed, punctuation to spaces. CJK and Arabic letters stay.
export function norm(s) {
  return String(s ?? '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
// Scripts written without spaces between words: match inside words there.
const CJK = /[぀-ヿ㐀-鿿가-힯]/;
// Arabic attaches "the" (ال) and some prepositions to the word; strip them for matching.
const arStem = (w) => w.replace(/^(و|ب|ل|ف)?ال(?=\S{2,})/, '').replace(/^(و|ب|ل)(?=\S{3,})/, '');
const tokens = (s) => norm(s).split(' ').filter(Boolean);
// Little words a reader adds around a country or fact ("population of Japan", "la France").
const STOP = new Set(['of', 'the', 'in', 'a', 'an', 'what', 'is', 'whats', 'how', 'for', 'and', 'de', 'del', 'la', 'el', 'los', 'las', 'le', 'les', 'du', 'des', 'da', 'do', 'dos', 'das', 'en', 'em', 'von', 'der', 'die', 'des', 'im', 'in', 'und', 'y', 'et', 'e', 'no', 'の', 'في', 'من']);

export const GROUP_ORDER = ['country', 'fact', 'money', 'airport', 'holiday', 'guide', 'teach', 'security'];
const TYPE = { c: 'country', f: 'fact', m: 'money', a: 'airport', h: 'holiday', g: 'guide', t: 'teach', s: 'security' };
// Small nudges so a country beats a page that mentions it, and so on.
const BOOST = { country: 8, fact: 5, money: 3, guide: 2, airport: 1, teach: 0, holiday: -2, security: -4 };
// When the page shows a fallback field (GDP at PPP when nominal is missing), the reader's
// word for the main field still finds it.
const FALLBACK = {
  'economy.gdp_nominal': ['economy.gdp_ppp'],
  'economy.gdp_per_capita_nominal': ['economy.gdp_per_capita_ppp'],
  'economy.currency': ['economy.exchange_rates'],
};

// How well a query matches one text (0 = no match).
function matchScore(q, qt, name, extra) {
  if (!q) return 0;
  if (name === q) return 100;
  const words = name.split(' ');
  // A short word or code typed whole ("eur", "gdp") counts more than a longer word that starts with it.
  const exact = q.length <= 4 && !q.includes(' ') && words.includes(q);
  if (name.startsWith(q)) return (exact ? 88 : 80) - Math.min(10, (name.length - q.length) / 4);
  if (exact) return 75 - Math.min(10, words.length);
  const wordsX = extra ? words.concat(extra.split(' ')) : words;
  const cjk = CJK.test(q);
  const has = (list, t) => list.some((w) => w.startsWith(t) || (cjk && w.includes(t)) || arStem(w).startsWith(arStem(t)));
  const content = qt.filter((t) => !STOP.has(t));
  const need = content.length ? content : qt;
  if (need.every((t) => has(words, t))) return 60 - Math.min(10, words.length);
  if (extra && extra.split(' ').some((w) => w === q.replace(/ /g, ''))) return 58; // a code: "jpn", "lhr"
  if (need.every((t) => has(wordsX, t))) return 45 - Math.min(10, words.length);
  if (cjk && (name.includes(q) || (extra && extra.includes(q)))) return 40;
  return 0;
}

// Builds the searchable lists once per index.
export function prepare(index, airports) {
  const countries = index.countries.map(([id, name, url, flag, region, aliases, facts, leaders, lmeta, sovereign]) => {
    const al = String(aliases || '').split('|').filter(Boolean);
    return {
      type: 'country', id, name, url, flag, sub: region, sovereign: !!sovereign,
      n: norm(name), x: norm(al.join(' ')), names: [norm(name), ...al.map(norm)].filter((s) => s.length >= 2),
      facts: (facts || []).map(([key, value, m]) => ({ key, label: index.labels?.[key] ?? key, value, meta: index.meta?.[m] ?? '', url: `${url}#${key}` })),
      leaders: (leaders || []).map(([role, who]) => ({ role, who })),
      leadersMeta: lmeta >= 0 ? index.meta?.[lmeta] ?? '' : '',
      leadersUrl: `${url}#leaders`,
    };
  });
  const pages = index.pages.map(([t, name, url, title, english]) => ({
    type: TYPE[t] ?? 'guide', name, url, english: !!english, n: norm(name), x: norm(title),
  }));
  const air = (airports?.airports ?? []).map(([iata, icao, name, city, place, large]) => {
    const c = countries.find((x) => x.id === place);
    const base = index.lang === 'en' ? '' : `/${index.lang}`;
    return {
      type: 'airport', name: `${name} (${iata})`, url: `${base}/airports/${place}/#${iata.toLowerCase()}`,
      sub: [city, c?.name].filter(Boolean).join(', '), flag: c?.flag ?? '', large: !!large,
      n: norm(name), x: norm(`${iata} ${icao} ${city} ${c?.name ?? ''}`), code: iata.toLowerCase(),
    };
  });
  const words = index.words ?? { leaders: [], facts: {} };
  const factWords = Object.entries(words.facts).map(([key, list]) => ({ keys: [key, ...(FALLBACK[key] ?? [])], words: list.map(norm) }));
  return { lang: index.lang, countries, pages, airports: air, leaderWords: words.leaders.map(norm), factWords, labels: index.labels ?? {} };
}

// Finds a country named inside the query; returns it with what is left of the query.
function findCountry(db, q) {
  let best = null;
  const cjk = CJK.test(q);
  for (const c of db.countries) {
    for (const nm of c.names) {
      if (nm.length < 2 || nm.length > q.length) continue;
      const i = q.indexOf(nm);
      if (i < 0) continue;
      // Whole words only, except in scripts written without spaces.
      const before = q[i - 1], after = q[i + nm.length];
      const whole = cjk || ((!before || before === ' ' || (before === 'ل' || before === 'ب')) && (!after || after === ' '));
      // Short codes (JP, US) only count when they are the whole query or a separate word.
      if (!whole || (nm.length <= 3 && nm !== q && !(before === undefined || before === ' '))) continue;
      const score = nm.length + (c.sovereign ? 0.5 : 0) + (nm === c.n ? 1 : 0);
      if (!best || score > best.score) best = { c, score, rest: (q.slice(0, i) + ' ' + q.slice(i + nm.length)).replace(/\s+/g, ' ').trim() };
    }
  }
  return best;
}

// Which key figure, or the leaders, the rest of the query asks about.
function askFor(db, rest, country) {
  if (!rest) return null;
  const r = rest.split(' ').filter((t) => !STOP.has(t)).join(' ') || rest;
  // The whole rest, then the longest word inside it ("gdp per capita" over "gdp"), then
  // the shortest word that starts with what was typed ("popul" -> "population").
  const hit = (w) => (r === w ? 1000 + w.length : r.includes(w) ? 500 + w.length
    : (r.length >= 3 && w.startsWith(r)) || (CJK.test(r) && w.includes(r)) ? 100 - (w.length - r.length) : 0);
  let best = null;
  const offer = (score, x) => { if (score > 0 && (!best || score > best.score)) best = { ...x, score }; };
  for (const fw of db.factWords) {
    const fact = fw.keys.map((k) => country.facts.find((f) => f.key === k)).find(Boolean);
    if (fact) for (const w of fw.words) if (w) offer(hit(w), { kind: 'fact', fact });
  }
  // Labels as shown on the page work too ("real gdp growth").
  for (const f of country.facts) { const l = norm(f.label); if (l) offer(hit(l), { kind: 'fact', fact: f }); }
  if (country.leaders.length) for (const w of db.leaderWords) if (w) offer(hit(w), { kind: 'leaders' });
  return best;
}

export function search(db, query, { limit = 6 } = {}) {
  const q = norm(query);
  if (!q) return { q, answer: null, groups: [], total: 0 };
  const qt = q.split(' ');
  let found = findCountry(db, q);
  if (found && found.rest) {
    // "japan population": the rest must read as a fact, a leader word or a page word.
    const ask = askFor(db, found.rest, found.c);
    found = { ...found, ask };
  }
  const answer = found ? {
    country: found.c,
    focus: found.ask?.kind === 'fact' ? found.ask.fact : null,
    leaders: found.ask?.kind === 'leaders' || (!found.rest && found.c.leaders.length) ? found.c.leaders : [],
    leadersMeta: found.c.leadersMeta,
    leadersUrl: found.c.leadersUrl,
    asksLeaders: found.ask?.kind === 'leaders',
  } : null;

  const scored = [];
  const consider = (it, s, bonus = 0) => { if (s > 0) s += bonus; if (s > 0) scored.push([s + (BOOST[it.type] ?? 0) - (it.english ? 3 : 0), it]); };
  for (const c of db.countries) consider(c, matchScore(q, qt, c.n, c.x), c.sovereign ? 1 : 0);
  // A country plus words ("japan holidays") should find pages about that country.
  for (const p of db.pages) {
    let s = matchScore(q, qt, p.n, p.x);
    // Security pages only when the query asks for more than the country's name.
    if (p.type === 'security' && found && !found.rest) s = 0;
    consider(p, s);
  }
  if (q.length >= 3 || (q.length === 3 && /^[a-z]{3}$/.test(q))) {
    for (const a of db.airports) {
      const s = a.code === q ? 90 : matchScore(q, qt, a.n, a.x);
      consider(a, s ? s + (a.large ? 2 : 0) - 6 : 0);
    }
  }
  scored.sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length);
  const byType = new Map();
  for (const [s, it] of scored) {
    if (answer && it === answer.country) continue;
    const list = byType.get(it.type) ?? [];
    if (!list.some((x) => x.url === it.url)) list.push({ ...it, score: s });
    byType.set(it.type, list);
  }
  const groups = [...byType.entries()]
    .map(([type, items]) => ({ type, items: items.slice(0, limit), more: Math.max(0, items.length - limit), top: items[0].score }))
    .sort((a, b) => b.top - a.top || GROUP_ORDER.indexOf(a.type) - GROUP_ORDER.indexOf(b.type));
  const total = scored.length;
  return { q, answer, groups, total };
}
