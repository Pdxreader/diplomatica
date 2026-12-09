#!/usr/bin/env node
// Refreshes two datasets from the Uppsala Conflict Data Program (UCDP), CC BY 4.0
// (https://ucdp.uu.se/downloads/):
//
//   datasets/ucdp-orgvio-cy   deaths in organized violence per country and year, from the
//                             UCDP Country-Year Dataset on Organized Violence within Country
//                             Borders: battle deaths in state-based conflict and all deaths
//                             (state-based, non-state and one-sided violence), 1989 onward.
//   datasets/ucdp-prio-acd    which state-based armed conflicts were active in the latest
//                             year, from the UCDP/PRIO Armed Conflict Dataset, with each
//                             conflict's battle deaths from the UCDP Battle-Related Deaths
//                             Dataset.
//
// UCDP publishes a new version each June (26.1 covers 1989-2025). The script tries next
// year's version first and falls back, so the monthly refresh picks a new release up.
// UCDP codes deaths in the West Bank and Gaza under Israel; the Israel rows say so.
//
//   npm run refresh:conflict      (run where ucdp.uu.se is reachable, e.g. the Refresh data Action)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { entityByIso3, writeObservations, writeJson, TODAY } from './lib.mjs';
import { parseCsv } from './un-wpp.mjs';
import { iso3ForGw, gwList } from '../lib/gw.mjs';

const FIRST_YEAR = 1989;
const RECENT = 5; // years kept for the non-state and one-sided breakdowns
const thisYear = new Date().getUTCFullYear();
// 26.1 -> "261". Newest first.
const VERSIONS = (process.env.UCDP_VERSION ? [process.env.UCDP_VERSION] : [thisYear - 2000 + 1, thisYear - 2000, thisYear - 2000 - 1].map((y) => `${y}1`));
const dotted = (v) => `${v.slice(0, -1)}.${v.slice(-1)}`;
const UA = { 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' };

async function download(url) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) { last = err; await new Promise((r) => setTimeout(r, 3000 * 2 ** i)); }
  }
  throw last;
}

// Downloads a UCDP CSV zip and returns its rows, trying versions newest first.
async function ucdpCsv(name, urlOf) {
  for (const v of VERSIONS) {
    const buf = await download(urlOf(v));
    if (!buf) continue;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ucdp-'));
    const zip = path.join(dir, 'data.zip');
    fs.writeFileSync(zip, buf);
    const list = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n').filter((f) => /\.csv$/i.test(f));
    if (!list.length) throw new Error(`${name} ${v}: no CSV in the zip`);
    const text = execFileSync('unzip', ['-p', zip, list[0]], { encoding: 'utf8', maxBuffer: 512 << 20 }).replace(/^﻿/, '');
    const rows = parseCsv(text).map((r) => Object.fromEntries(Object.entries(r).map(([k, x]) => [k.trim().toLowerCase().replace(/_cy$/, ''), x])));
    console.log(`${name}: version ${dotted(v)}, ${rows.length} rows, columns ${Object.keys(rows[0] ?? {}).join(', ')}`);
    return { version: v, rows };
  }
  throw new Error(`${name}: no version found among ${VERSIONS.join(', ')}`);
}

const num = (x) => (x === '' || x == null || Number.isNaN(Number(x)) ? null : Number(x));
const fmt = (n) => n.toLocaleString('en-US');
const entityFor = (gw, year) => { const iso = iso3ForGw(gw, year); return iso ? entityByIso3.get(iso) ?? null : null; };
const ISRAEL_NOTE = 'UCDP records deaths in the West Bank and Gaza under Israel, so this figure includes them.';

// ---------- Country-year deaths ----------
export const CY_FIELDS = [
  { key: 'conflict.deaths_total', col: 'cumulative_total_deaths_in_orgvio_best', low: 'cumulative_total_deaths_in_orgvio_low', high: 'cumulative_total_deaths_in_orgvio_high', all: true,
    label: 'Deaths in organized violence', description: 'Everyone killed on the country\'s territory in the year in state-based armed conflict, fighting between non-state groups, and one-sided violence against civilians, as counted by UCDP (best estimate). Only events with a known perpetrator and at least 25 deaths in the year for that conflict, dyad or actor count.' },
  { key: 'conflict.battle_deaths', col: 'sb_total_deaths_best', low: 'sb_total_deaths_low', high: 'sb_total_deaths_high', all: true,
    label: 'Battle deaths in state-based conflict', description: 'Deaths on the country\'s territory in fighting where at least one side is a government (combatants and civilians killed in the fighting), as counted by UCDP (best estimate).' },
  { key: 'conflict.non_state_deaths', col: 'ns_total_deaths_best', low: 'ns_total_deaths_low', high: 'ns_total_deaths_high',
    label: 'Deaths in non-state conflict', description: 'Deaths on the country\'s territory in fighting between armed groups where neither side is a government (rebel groups, militias, organized criminal or communal groups), as counted by UCDP (best estimate).' },
  { key: 'conflict.one_sided_deaths', col: 'os_total_deaths_best', low: 'os_total_deaths_low', high: 'os_total_deaths_high',
    label: 'Civilians killed in one-sided violence', description: 'Civilians deliberately killed on the country\'s territory by a government or a formally organized armed group, as counted by UCDP (best estimate).' },
];

export function cyRows(rows, version) {
  const v = dotted(version);
  const years = rows.map((r) => num(r.year)).filter(Boolean);
  const last = Math.max(...years);
  const out = new Map();
  const world = new Map(); // key -> year -> sum
  const push = (id, r) => { if (!out.has(id)) out.set(id, []); out.get(id).push(r); };
  for (const r of rows) {
    const year = num(r.year);
    if (!year || year < FIRST_YEAR) continue;
    for (const f of CY_FIELDS) {
      const best = num(r[f.col]);
      if (best == null) continue;
      if (!world.has(f.key)) world.set(f.key, new Map());
      world.get(f.key).set(year, (world.get(f.key).get(year) ?? 0) + best);
    }
    const id = entityFor(r.country_id, year);
    if (!id) continue;
    for (const f of CY_FIELDS) {
      if (!f.all && year <= last - RECENT) continue;
      const best = num(r[f.col]);
      if (best == null) continue;
      const lo = num(r[f.low]), hi = num(r[f.high]);
      const range = lo != null && hi != null && (lo !== best || hi !== best) ? `UCDP's range: ${fmt(lo)} to ${fmt(hi)}.` : null;
      push(id, {
        entity_id: id, field_key: f.key, value: best, value_num: best, unit: 'deaths', period: String(year), as_of: `${year}-12-31`,
        source_id: 'ucdp-orgvio-cy', license_id: 'cc-by-4.0', method: 'estimate', retrieved_at: TODAY,
        note: [range, id === 'israel' ? ISRAEL_NOTE : null].filter(Boolean).join(' ') || null,
        release: `UCDP Country-Year Dataset on Organized Violence within Country Borders, version ${v}`,
        url: 'https://ucdp.uu.se/downloads/#organizedviolencecy',
      });
    }
  }
  // World totals: the sum over every country in the dataset (including states that no longer exist).
  for (const f of CY_FIELDS) {
    for (const [year, sum] of world.get(f.key) ?? []) {
      if (!f.all && year <= last - RECENT) continue;
      push('world', {
        entity_id: 'world', field_key: f.key, value: sum, value_num: sum, unit: 'deaths', period: String(year), as_of: `${year}-12-31`,
        source_id: 'ucdp-orgvio-cy', license_id: 'cc-by-4.0', method: 'derived', retrieved_at: TODAY,
        note: 'Sum of UCDP\'s best estimates for every country in the year.',
        release: `UCDP Country-Year Dataset on Organized Violence within Country Borders, version ${v}`,
        url: 'https://ucdp.uu.se/downloads/#organizedviolencecy',
      });
    }
  }
  return { rows: out, last };
}

// ---------- Active state-based conflicts ----------
const TYPE = { 1: 'extrasystemic', 2: 'interstate', 3: 'intrastate', 4: 'internationalized intrastate' };
const INCOMP = { 1: 'territory', 2: 'government', 3: 'government and territory' };
const INTENSITY = { 1: 'minor armed conflict (25 to 999 battle deaths in the year)', 2: 'war (1,000 or more battle deaths in the year)' };

// UCDP adds former names in brackets ("Russia (Soviet Union)"); the short label drops them.
const plain = (s) => String(s ?? '').replace(/\s*\([^)]*\)/g, '').trim();
export function conflictName(c) {
  if (String(c.type_of_conflict) === '2') return `${plain(c.side_a.replace(/^Government of /, ''))} vs ${plain(c.side_b.replace(/^Government of /, ''))}`;
  const where = plain(c.location.split(',')[0]);
  return `${where}: ${c.territory_name?.trim() || 'Government'}`;
}

export function conflictItem(c, deaths, year) {
  const start = String(c.start_date ?? '').slice(0, 4);
  const episode = String(c.start_date2 ?? '').slice(0, 4);
  const parts = [
    `${c.side_a} vs ${c.side_b}.`,
    `${TYPE[c.type_of_conflict] ? TYPE[c.type_of_conflict].charAt(0).toUpperCase() + TYPE[c.type_of_conflict].slice(1) : 'Armed'} conflict over ${INCOMP[c.incompatibility] ?? 'an incompatibility'}${c.territory_name ? ` (${c.territory_name})` : ''}.`,
    `In ${year}: ${INTENSITY[c.intensity_level] ?? 'active'}${deaths != null ? `, about ${fmt(deaths)} battle deaths` : ''}.`,
    start ? `First recorded ${start}${episode && episode !== start ? `; current episode since ${episode}` : ''}.` : null,
    c.side_a_2nd || c.side_b_2nd ? `Supported with troops by: ${[c.side_a_2nd, c.side_b_2nd].filter(Boolean).join('; ')}.` : null,
  ].filter(Boolean);
  return { label: conflictName(c), text: parts.join(' '), conflict_id: String(c.conflict_id), intensity: Number(c.intensity_level), type: TYPE[c.type_of_conflict] ?? null, deaths: deaths ?? null, location: c.location, start: start || null };
}

export function acdRows(acd, brd, version, covered) {
  const v = dotted(version);
  const last = Math.max(...acd.map((r) => num(r.year)).filter(Boolean));
  const deaths = new Map(brd.filter((r) => num(r.year) === last).map((r) => [String(r.conflict_id), num(r.bd_best)]));
  const active = acd.filter((r) => num(r.year) === last);
  const located = new Map(), party = new Map();
  const add = (m, id, item) => { if (!m.has(id)) m.set(id, []); if (!m.get(id).some((x) => x.conflict_id === item.conflict_id)) m.get(id).push(item); };
  for (const c of active) {
    const item = conflictItem(c, deaths.get(String(c.conflict_id)), last);
    const where = new Set(gwList(c.gwno_loc).map((g) => entityFor(g, last)).filter(Boolean));
    for (const id of where) add(located, id, item);
    for (const col of ['gwno_a', 'gwno_b', 'gwno_a_2nd', 'gwno_b_2nd']) {
      for (const g of gwList(c[col])) {
        const id = entityFor(g, last);
        if (!id || where.has(id)) continue;
        add(party, id, { ...item, role: col.endsWith('_2nd') ? 'supporting with troops' : 'party' });
      }
    }
  }
  const byIntensity = (a, b) => b.intensity - a.intensity || (b.deaths ?? 0) - (a.deaths ?? 0) || a.label.localeCompare(b.label);
  const base = (id) => ({ entity_id: id, period: String(last), as_of: `${last}-12-31`, source_id: 'ucdp-prio-acd', license_id: 'cc-by-4.0', method: 'reported', retrieved_at: TODAY,
    release: `UCDP/PRIO Armed Conflict Dataset version ${v}; battle deaths from the UCDP Battle-Related Deaths Dataset version ${v}`, url: 'https://ucdp.uu.se/downloads/#armedconflict' });
  const out = new Map();
  // Every country UCDP covers gets a status row, including "no conflict".
  for (const e of covered) {
    const here = (located.get(e) ?? []).sort(byIntensity);
    const abroad = (party.get(e) ?? []).sort(byIntensity);
    const level = Math.max(0, ...here.map((x) => x.intensity));
    const rows = [{
      ...base(e), field_key: 'conflict.status', unit: 'intensity (0-2)', value_num: level,
      value: { text: level === 2 ? `War: at least one state-based armed conflict on its territory with 1,000 or more battle deaths in ${last}` : level === 1 ? `Minor armed conflict: at least one state-based armed conflict on its territory with 25 to 999 battle deaths in ${last}, none reaching 1,000` : `No state-based armed conflict on its territory with 25 or more battle deaths in ${last}` },
      note: e === 'israel' ? 'UCDP records fighting in the West Bank and Gaza under Israel, so conflicts there count here.' : null,
    }];
    if (here.length) rows.push({ ...base(e), field_key: 'conflict.active_conflicts', unit: 'conflicts', value_num: here.length, value: { items: here }, note: null });
    if (abroad.length) rows.push({ ...base(e), field_key: 'conflict.foreign_conflicts', unit: 'conflicts', value_num: abroad.length, value: { items: abroad.map((x) => ({ ...x, text: `${x.role === 'party' ? 'A direct party' : 'Sent troops in support of one side'}. ${x.text}` })) }, note: null });
    out.set(e, rows);
  }
  return { rows: out, last, active: active.length };
}

export const ACD_FIELDS = [
  { key: 'conflict.status', category: 'conflict', label: 'Armed conflict status', description: 'Whether a state-based armed conflict (one where at least one side is a government) caused 25 or more battle deaths on the country\'s territory in the latest year UCDP covers, and whether any reached 1,000 (a war).', unit: 'intensity (0-2)', value_type: 'text', rankable: false, higher_is: 'worse' },
  { key: 'conflict.active_conflicts', category: 'conflict', label: 'Active armed conflicts', description: 'State-based armed conflicts fought on the country\'s territory in the latest year UCDP covers, with the sides, what they fight over, and battle deaths.', unit: 'conflicts', value_type: 'list', rankable: false, higher_is: 'worse' },
  { key: 'conflict.foreign_conflicts', category: 'conflict', label: 'Armed conflicts abroad', description: 'State-based armed conflicts outside the country in which its government fought as a party or sent troops to support one side, in the latest year UCDP covers.', unit: 'conflicts', value_type: 'list', rankable: false, higher_is: 'neutral' },
];

async function main() {
  const cy = await ucdpCsv('Organized violence country-year', (v) => `https://ucdp.uu.se/downloads/organizedviolencecy/organizedviolencecy-${v}-csv.zip`);
  const acd = await ucdpCsv('UCDP/PRIO Armed Conflict', (v) => `https://ucdp.uu.se/downloads/ucdpprio/ucdp-prio-acd-${v}-csv.zip`);
  const brd = await ucdpCsv('Battle-Related Deaths (conflict)', (v) => `https://ucdp.uu.se/downloads/brd/ucdp-brd-conf-${v}-csv.zip`);

  // Unmapped country codes, so a new state shows up in the log.
  const unmapped = new Set(cy.rows.filter((r) => num(r.year) >= 1992 && !entityFor(r.country_id, num(r.year))).map((r) => `${r.country_id} ${r.country}`));
  if (unmapped.size) console.log(`Not mapped to a page: ${[...unmapped].join('; ')}`);

  const a = cyRows(cy.rows, cy.version);
  if (a.rows.size < 150) throw new Error(`only ${a.rows.size} places from the country-year file; not overwriting`);
  const ra = writeObservations('ucdp-orgvio-cy', a.rows);
  const cite = `Sundberg, Ralph & Erik Melander (2013). Introducing the UCDP Georeferenced Event Dataset. Journal of Peace Research 50(4); and the UCDP Country-Year Dataset on Organized Violence within Country Borders codebook, version ${dotted(cy.version)}.`;
  writeJson('datasets/ucdp-orgvio-cy/source.json', {
    id: 'ucdp-orgvio-cy', publisher: 'Uppsala Conflict Data Program (UCDP), Uppsala University', short_name: 'UCDP',
    dataset: `UCDP Country-Year Dataset on Organized Violence within Country Borders, version ${dotted(cy.version)}`,
    url: 'https://ucdp.uu.se/downloads/#organizedviolencecy', license_id: 'cc-by-4.0',
    cadence: 'new version each June; checked monthly by the Refresh data workflow', priority: 50, last_checked: TODAY,
    note: `Covers ${FIRST_YEAR}-${a.last}. Deaths are counted where they happened, by the country's borders. Citation: ${cite}`,
    refresh: 'npm run refresh:conflict',
  });
  writeJson('datasets/ucdp-orgvio-cy/fields.json', CY_FIELDS.map((f, i) => ({ key: f.key, order: 4 + i, aliases: [], category: 'conflict', label: f.label, description: f.description, unit: 'deaths', value_type: 'number', factbook_name: null, tier: 'free', rankable: true, higher_is: 'worse' })));
  console.log(`ucdp-orgvio-cy: ${ra.entities} places, ${ra.total} rows, ${ra.changed} changed (to ${a.last})`);

  const covered = new Set(cy.rows.filter((r) => num(r.year) === a.last).map((r) => entityFor(r.country_id, a.last)).filter(Boolean));
  const b = acdRows(acd.rows, brd.rows, acd.version, covered);
  const rb = writeObservations('ucdp-prio-acd', b.rows, { keyOf: (x) => x.field_key });
  writeJson('datasets/ucdp-prio-acd/source.json', {
    id: 'ucdp-prio-acd', publisher: 'Uppsala Conflict Data Program (UCDP), Uppsala University, and Peace Research Institute Oslo (PRIO)', short_name: 'UCDP/PRIO',
    dataset: `UCDP/PRIO Armed Conflict Dataset and UCDP Battle-Related Deaths Dataset, version ${dotted(acd.version)}`,
    url: 'https://ucdp.uu.se/downloads/#armedconflict', license_id: 'cc-by-4.0',
    cadence: 'new version each June; checked monthly by the Refresh data workflow', priority: 50, last_checked: TODAY,
    note: `${b.active} state-based armed conflicts active in ${b.last}. Citation: Gleditsch, Nils Petter, Peter Wallensteen, Mikael Eriksson, Margareta Sollenberg & Håvard Strand (2002). Armed Conflict 1946-2001: A New Dataset. Journal of Peace Research 39(5); and the UCDP/PRIO Armed Conflict Dataset and UCDP Battle-Related Deaths Dataset codebooks, version ${dotted(acd.version)}.`,
    refresh: 'npm run refresh:conflict',
  });
  writeJson('datasets/ucdp-prio-acd/fields.json', ACD_FIELDS.map((f, i) => ({ key: f.key, order: 1 + i, aliases: [], category: f.category, label: f.label, description: f.description, unit: f.unit, value_type: f.value_type, factbook_name: null, tier: 'free', rankable: f.rankable, higher_is: f.higher_is })));
  console.log(`ucdp-prio-acd: ${b.active} active conflicts in ${b.last}; ${rb.entities} places, ${rb.changed} changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
