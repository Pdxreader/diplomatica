// The audit of the CIA World Factbook's final edition (/cia-world-factbook-errors/).
//
// data/factbook-audit/findings.json lists lines that were already wrong or out of date
// when the Factbook closed on 4 February 2026, each confirmed for that exact line in an
// official document (a government, parliament, court, election authority or official
// observer mission). What the Factbook said is never typed by hand: it is read from
// datasets/cia-factbook at build time, and `quote` narrows a long line to the part that
// was wrong (tests/factbook-audit.test.mjs checks that it is there).
//
// The other checks need no outside source, because the Factbook's own text shows them:
// "next election" dates that had already passed, party seats that add to more than the
// chamber, and the year of each public debt figure. They are counted here too.
//
// `correct` is a small token ({t:'years',n:8}), so every language writes it in its own
// words (src/i18n/guides/errors/{lang}.js) and the CSV and API use the English ones.
import fs from 'node:fs';
import path from 'node:path';
import { SITE, getEntities, getEntity, observationsOf } from './data.js';
import { localeOf } from '../i18n/locales.js';
import { num, pct, period } from '../i18n/format.js';
import { EN } from '../i18n/guides/errors/en.js';

const once = (fn) => { let v, done = false; return () => (done ? v : ((v = fn()), (done = true), v)); };
export const AUDIT_PATH = '/cia-world-factbook-errors/';
export const AUDIT_CSV = '/cia-world-factbook-errors.csv';
export const AUDIT_MD = '/cia-world-factbook-errors.md';
export const AUDIT_JSON = '/v1/factbook-audit.json';
export const AUDIT_CLOSED = '2026-02-04';
// A date in the last 60 days before closing is not counted against the Factbook.
export const AUDIT_CUTOFF = '2025-12-06';
export const AUDIT_CHECKED = '2026-12-30';
export const AUDIT_GROUPS = ['citizenship', 'elections', 'other'];
export const AUDIT_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
// The earlier recheck of our own correction list, told on the page so nobody reads the
// audit as larger than it is (project files, corrections-check.csv).
export const RECHECK = { all: 843, checked: 413, confirmed: 202, partly: 145, fixed: 26, wikipedia: 22, unconfirmed: 18 };

const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const LEG = ['government.legislative_branch', 'government.legislature_lower', 'government.legislature_upper'];
const EXEC = 'government.executive_branch';
// The newest figure the final edition gave for a field (some fields list several years).
export const factbookObs = (id, key) => observationsOf(id, key).filter((o) => o.source_id === 'cia-factbook-final').sort((a, b) => String(b.period).localeCompare(String(a.period)))[0] ?? null;
export function factbookLine(id, key, label) {
  const it = factbookObs(id, key)?.value?.items?.find((i) => i.label === label);
  return it ? strip(it.text) : null;
}
export const archivedPage = (id) => `https://web.archive.org/web/2026/https://www.cia.gov/the-world-factbook/countries/${CIA_SLUG[id] ?? id}/`;
// Country slugs on cia.gov that differ from our ids, for the places in the audit.
const CIA_SLUG = { micronesia: 'micronesia-federated-states-of', 'the-gambia': 'gambia-the', 'south-korea': 'korea-south', 'republic-of-the-congo': 'congo-republic-of-the' };

// ---- Confirmed lines ----
export const auditFindings = once(() => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/factbook-audit/findings.json'), 'utf8')).findings.map((f) => {
  const line = factbookLine(f.place, f.field, f.line);
  return { ...f, entity: getEntity(f.place), full: line, said: f.quote ?? line };
}));
export const auditCounts = once(() => {
  const F = auditFindings();
  return {
    total: F.length,
    places: new Set(F.map((f) => f.place)).size,
    ...Object.fromEntries(AUDIT_GROUPS.map((g) => [g, F.filter((f) => f.group === g).length])),
    residence: F.filter((f) => f.line.startsWith('residency')).length,
    dual: F.filter((f) => f.line.startsWith('dual')).length,
    dualNo: F.filter((f) => f.line.startsWith('dual') && f.said === 'no').length,
    descent: F.filter((f) => f.line.startsWith('citizenship by descent')).length,
  };
});

// The correct value in words, in a language.
export function dateText(lang, from, to) {
  if (!to) return period(lang, from);
  const f = new Intl.DateTimeFormat(localeOf(lang).intl, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  return f.formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`));
}
export function correctText(lang, c, T = EN.errors.correct) {
  switch (c.t) {
    case 'date': return dateText(lang, c.from, c.to);
    case 'share': return `${c.who}: ${pct(lang, c.n)}`;
    case 'name': return `David ${c.to}`;
    case 'years': case 'termYears': return T.years(num(lang, c.n, 0), c.n);
    case 'yearsOf': return T.yearsOf(num(lang, c.n, 0), num(lang, c.of, 0));
    case 'yearsPermanent': return T.yearsPermanent(num(lang, c.n, 0), num(lang, c.other, 0));
    default: return T[c.t];
  }
}

// ---- Citizenship rules by age (the drawn chart) ----
export const ruleAges = once(() => auditFindings().filter((f) => f.group === 'citizenship' && f.since)
  .map((f) => ({ f, since: Number(f.since), years: Number(AUDIT_CLOSED.slice(0, 4)) - Number(f.since), kind: f.line.startsWith('dual') ? 'dual' : f.line.startsWith('residency') ? 'residence' : 'descent' }))
  .sort((a, b) => b.years - a.years || a.f.entity.name.localeCompare(b.f.entity.name)));

// ---- "Next election" dates that had already passed ----
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// The last day a plain date can mean; null for anything longer than a date, so lines that
// explain a postponement are never counted.
export function lastDay(text) {
  const s = strip(text);
  let m;
  const iso = (y, mo, d) => new Date(Date.UTC(y, mo, d)).toISOString().slice(0, 10);
  if ((m = s.match(/^(\d{4})$/))) return `${m[1]}-12-31`;
  if ((m = s.match(/^([A-Z][a-z]+) (\d{4})$/)) && MONTHS.includes(m[1])) return iso(+m[2], MONTHS.indexOf(m[1]) + 1, 0);
  if ((m = s.match(/^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/)) && MONTHS.includes(m[2])) return iso(+m[3], MONTHS.indexOf(m[2]), +m[1]);
  return null;
}
export const pastNext = once(() => getEntities().flatMap((e) => [...LEG, EXEC].flatMap((key) => {
  const text = (factbookObs(e.id, key)?.value?.items ?? []).filter((i) => /expected date of next/.test(i.label ?? '')).map((i) => strip(i.text));
  return text.map((t) => ({ entity: e, field: key, said: t, last: lastDay(t) })).filter((x) => x.last && x.last < AUDIT_CUTOFF);
})).sort((a, b) => a.last.localeCompare(b.last) || a.entity.name.localeCompare(b.entity.name)));

// ---- Party seats that add to more than the chamber ----
// Malta and New Zealand also add to more, but there the law can add extra seats.
const EXTRA_SEATS = new Set(['malta', 'new-zealand']);
export const seatSums = once(() => getEntities().flatMap((e) => LEG.flatMap((key) => {
  const size = Number(factbookLine(e.id, key, 'number of seats')?.match(/^(\d+)/)?.[1]);
  const parties = factbookLine(e.id, key, 'parties elected and seats per party');
  if (!size || !parties || EXTRA_SEATS.has(e.id)) return [];
  const sum = [...parties.matchAll(/\((\d+)\)/g)].reduce((a, m) => a + Number(m[1]), 0);
  return sum > size ? [{ entity: e, field: key, size, sum }] : [];
})).sort((a, b) => (b.sum - b.size) - (a.sum - a.size)));

// ---- Year of the public debt figure ----
export const DEBT_KEY = 'economy.public_debt';
export const debtYears = once(() => {
  const rows = getEntities().map((e) => ({ entity: e, year: Number(String(factbookObs(e.id, DEBT_KEY)?.period ?? '').slice(0, 4)) })).filter((r) => r.year);
  const by = new Map();
  for (const r of rows) by.set(r.year, (by.get(r.year) ?? 0) + 1);
  const years = [...by].map(([year, n]) => ({ year, n })).sort((a, b) => a.year - b.year);
  return { rows, years, total: rows.length, old: rows.filter((r) => r.year <= 2017).length };
});

// ---- Downloads ----
const COLUMNS = ['id', 'group', 'place_id', 'place', 'field_key', 'line', 'factbook_text', 'correct', 'correct_since', 'source', 'source_url', 'archived_factbook_page', 'checked', 'license'];
export const auditRows = () => auditFindings().map((f) => ({
  id: f.id, group: f.group, place_id: f.place, place: f.entity.name, field_key: f.field, line: f.line,
  factbook_text: f.said, correct: correctText('en', f.correct), correct_since: f.since ?? '',
  source: f.source, source_url: f.url, archived_factbook_page: archivedPage(f.place), checked: AUDIT_CHECKED, license: 'CC BY 4.0',
}));
export function auditCsv() {
  const q = (s) => (/[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
  return [COLUMNS.join(','), ...auditRows().map((r) => COLUMNS.map((c) => q(r[c])).join(','))].join('\n') + '\n';
}
export const auditCite = () => `Diplomatica. "Errors in the Final CIA World Factbook: An Audit." ${period('en', AUDIT_CHECKED)}. ${SITE}${AUDIT_PATH}`;
export function auditJson() {
  const c = auditCounts(), d = debtYears();
  return {
    name: 'Errors in the final CIA World Factbook', url: `${SITE}${AUDIT_PATH}`, csv: `${SITE}${AUDIT_CSV}`,
    factbook_closed: AUDIT_CLOSED, checked: AUDIT_CHECKED, license: { id: 'cc-by-4.0', url: AUDIT_LICENSE }, cite: auditCite(),
    note: 'Lines already wrong or out of date when the CIA World Factbook closed, each confirmed in an official document. Not a random sample, so it gives no error rate.',
    counts: { confirmed_lines: c.total, places: c.places, citizenship: c.citizenship, elections: c.elections, other: c.other },
    findings: auditRows(),
    next_election_dates_passed: pastNext().map((x) => ({ place_id: x.entity.id, field_key: x.field, factbook_text: x.said })),
    party_seats_above_chamber: seatSums().map((x) => ({ place_id: x.entity.id, field_key: x.field, seats: x.size, party_seats: x.sum })),
    public_debt_years: { places: d.total, in_2017_or_earlier: d.old, by_year: Object.fromEntries(d.years.map((y) => [y.year, y.n])) },
  };
}

// ---- Drawn chart ----
export const AUDIT_IMAGE_PATH = '/media/maps/cia-world-factbook-outdated-citizenship-rules.svg';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const KIND = { dual: 'dual citizenship', residence: 'years of residence', descent: 'citizenship by descent' };
const W = 1000, ROW = 27, TOP = 118, LEFT = 330, RIGHT = 90;
const NAME = 'Years a citizenship rule was out of date when the CIA World Factbook closed';
export const auditImage = () => ({
  path: AUDIT_IMAGE_PATH, width: W, height: TOP + ruleAges().length * ROW + 74, name: NAME,
  basedOn: ['https://www.cia.gov/the-world-factbook/'],
});
export function auditSvg() {
  const rows = ruleAges(), { height: H } = auditImage();
  const max = Math.max(...rows.map((r) => r.years));
  const w = (n) => ((W - LEFT - RIGHT) * n) / max;
  const bars = rows.map((r, i) => {
    const y = TOP + i * ROW;
    return `<text class="n" x="${LEFT - 12}" y="${y + 15}" text-anchor="end"><tspan class="b">${esc(r.f.entity.name)}</tspan>, ${KIND[r.kind]}</text><rect class="${r.kind}" x="${LEFT}" y="${y + 2}" width="${w(r.years).toFixed(1)}" height="18" rx="3"/><text class="v" x="${(LEFT + w(r.years) + 8).toFixed(1)}" y="${y + 16}">${r.years} <tspan class="y">(${r.since})</tspan></text>`;
  }).join('\n');
  const legend = Object.entries(KIND).map(([k, t], i) => `<rect class="${k}" x="${24 + i * 230}" y="82" width="14" height="14" rx="3"/><text class="s" x="${44 + i * 230}" y="94">${t[0].toUpperCase()}${t.slice(1)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(NAME)}</title>
<desc id="d">${esc(rows.map((r) => `${r.f.entity.name}, ${KIND[r.kind]}: rule changed in ${r.since}, ${r.years} years earlier`).join('; '))}.</desc>
<style>
.bg{fill:#fbfaf7}.h{font:700 22px ${FONT};fill:#0b2f33}.s{font:15px ${FONT};fill:#4a5a5c}.n{font:14px ${FONT};fill:#4a5a5c}.b{font-weight:600;fill:#0b2f33}.v{font:600 14px ${FONT};fill:#0b2f33}.y{font-weight:400;fill:#4a5a5c}.f{font:13px ${FONT};fill:#4a5a5c}
.dual{fill:#2f8a91}.residence{fill:#c9a227}.descent{fill:#c97b5a}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.h,.b,.v{fill:#eef3f3}.s,.n,.y,.f{fill:#a9b6b8}.dual{fill:#4fb0b7}}
</style>
<rect class="bg" width="${W}" height="${H}"/>
<text class="h" x="24" y="38">${esc(NAME)}</text>
<text class="s" x="24" y="64">Years from the change of law (in brackets) to 2026, for rules the final edition still showed in their old form</text>
${legend}
${bars}
<text class="f" x="24" y="${H - 36}">Only rules whose year of change is given in the official document checked. Factbook text: CIA World Factbook, final edition (public domain).</text>
<text class="f" x="24" y="${H - 14}">Diplomatica, CC BY 4.0 · Checked ${period('en', AUDIT_CHECKED)} · Sources for each rule: diplomatica.io${AUDIT_PATH}</text>
</svg>`;
}

// ---- Numbers for the page text, formatted for a language ----
export const bodyOf = (key) => ({ [EXEC]: 'exec', [LEG[0]]: 'leg', [LEG[1]]: 'lower', [LEG[2]]: 'upper' })[key] ?? null;
// Share of a field's final-edition figures that are for 2023 or later.
function recentShare(key) {
  const years = getEntities().map((e) => Number(String(factbookObs(e.id, key)?.period ?? '').slice(0, 4))).filter(Boolean);
  return (100 * years.filter((y) => y >= 2023).length) / years.length;
}
export const recent = once(() => ({ population: recentShare('people.population'), gdp: recentShare('economy.gdp_ppp') }));
export function auditNumbers(lang) {
  const n = (v) => num(lang, v, 0), c = auditCounts(), d = debtYears(), r = RECHECK;
  return {
    total: n(c.total), places: n(c.places), citizenship: n(c.citizenship), elections: n(c.elections), dualNo: n(c.dualNo), rules: n(ruleAges().length),
    next: n(pastNext().length), seats: n(seatSums().length), debtTotal: n(d.total), debtOld: n(d.old),
    popRecent: pct(lang, recent().population, 0), gdpRecent: pct(lang, recent().gdp, 0), checked: period(lang, AUDIT_CHECKED),
    rcAll: n(r.all), rcChecked: n(r.checked), rcConfirmed: n(r.confirmed), rcPartly: n(r.partly), rcFixed: n(r.fixed), rcWikipedia: n(r.wikipedia), rcUnconfirmed: n(r.unconfirmed), rcRest: n(r.all - r.checked),
  };
}
