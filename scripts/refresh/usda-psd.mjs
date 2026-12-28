#!/usr/bin/env node
// Refreshes datasets/usda-psd/ from the USDA Foreign Agricultural Service's
// Production, Supply and Distribution (PSD) database: how much of each major crop
// and meat every country produces, consumes, imports and exports, by marketing year.
// Licence: CC BY 4.0, as USDA lists the dataset on data.gov
// (https://catalog.data.gov/dataset/production-supply-and-distribution-database).
//
// Reads the bulk CSV (no API key needed). The container can't reach apps.fas.usda.gov;
// the Refresh data and Refresh USDA crops workflows can.
//
// Writes:
//   - observations/<entity>.json: agriculture.<commodity>_{production,consumption,imports,exports}
//     in metric tonnes, for the last three marketing years USDA has estimated (projections for the
//     marketing year now starting are left out), plus agriculture.food_trade_year.
//   - world.json: world totals per commodity and year, for shares and the hub page.
//   - unmatched.json: PSD country names we could not map to a place (check after each run).
//
// The European Union is one PSD country for most commodities (USDA does not split it by
// member state), so its figures go on the European Union page, not on France or Germany.
//
//   npm run refresh:usda            # download and rebuild
//   npm run refresh:usda -- --file psd.csv   # use a CSV already downloaded (unzipped)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { ROOT, TODAY, entities, writeObservations, writeJson } from './lib.mjs';
import { COMMODITIES, MEASURES, fieldKey } from './usda-psd-commodities.mjs';

const SOURCE = 'usda-psd';
const LICENSE = 'cc-by-4.0';
const ZIPS = [
  'https://apps.fas.usda.gov/psdonline/downloads/psd_alldata_csv.zip',
  'https://apps.fas.usda.gov/psdonline/downloads/psd_alldata.zip',
];
const PAGE = 'https://apps.fas.usda.gov/psdonline/app/index.html#/app/advQuery';
const YEARS_KEPT = 3;
const UA = 'Mozilla/5.0 (compatible; DiplomaticaFactbook-refresh/1.0; +https://diplomatica.io/sources/)';

// ---- Download ----
async function download() {
  const fileArg = process.argv.indexOf('--file');
  if (fileArg > 0) return process.argv[fileArg + 1];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usda-psd-'));
  for (const url of ZIPS) {
    for (let i = 0; i < 3; i++) {
      try {
        const zip = path.join(dir, 'psd.zip');
        // curl first: Node's fetch rejects some US government certificate chains.
        try {
          execFileSync('curl', ['-sS', '-L', '--fail', '--retry', '2', '--max-time', '600', '-A', UA, '-o', zip, url], { stdio: ['ignore', 'inherit', 'inherit'] });
        } catch (curlErr) {
          console.warn(`curl: ${curlErr.message.split('\n')[0]}; trying fetch`);
          const res = await fetch(url, { headers: { 'user-agent': UA } });
          if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
          fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
        }
        execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
        const csv = fs.readdirSync(dir).find((f) => f.toLowerCase().endsWith('.csv'));
        if (!csv) throw new Error('no CSV in the zip');
        console.log(`Downloaded ${url} -> ${csv} (${Math.round(fs.statSync(path.join(dir, csv)).size / 1e6)} MB)`);
        return path.join(dir, csv);
      } catch (err) {
        console.warn(`${url}: ${err.message}${err.cause ? ` (${err.cause.code ?? ''} ${err.cause.message ?? err.cause})` : ''}`);
        if (/404/.test(err.message)) break;
        await new Promise((r) => setTimeout(r, 3000 * 2 ** i));
      }
    }
  }
  throw new Error('Could not download the PSD bulk file.');
}

// One CSV line (quoted fields with commas, doubled quotes).
function splitLine(line) {
  const out = []; let cell = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { out.push(cell); cell = ''; }
    else cell += c;
  }
  out.push(cell);
  return out.map((s) => s.trim());
}

// ---- Places ----
// PSD country codes are the US government's GEC (FIPS 10-4) codes, which the CIA Factbook
// also used, so most match entities.gec. Names are the fallback.
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const byGec = new Map(entities.filter((e) => e.gec).map((e) => [e.gec.toUpperCase(), e.id]));
const byName = new Map();
for (const e of entities) for (const n of [e.name, e.former_name, e.name_official]) if (n) byName.set(norm(n), e.id);
const NAMES = {
  'european union': 'european-union', 'eu 27': 'european-union', 'eu 28': 'european-union',
  'burma': 'burma', 'myanmar': 'burma', 'korea south': 'south-korea', 'korea north': 'north-korea',
  'korea republic of': 'south-korea', 'congo kinshasa': 'democratic-republic-of-the-congo',
  'congo brazzaville': 'republic-of-the-congo', 'cote d ivoire': 'cote-divoire', 'ivory coast': 'cote-divoire',
  'taiwan': 'taiwan', 'hong kong': 'hong-kong', 'macau': 'macau', 'turkey': 'turkey', 'turkiye': 'turkey',
  'russia': 'russia', 'russian federation': 'russia', 'vietnam': 'vietnam', 'viet nam': 'vietnam', 'iran': 'iran',
  'syria': 'syria', 'laos': 'laos', 'bolivia': 'bolivia', 'venezuela': 'venezuela', 'tanzania': 'tanzania',
  'gambia the': 'the-gambia', 'gambia': 'the-gambia', 'bahamas the': 'the-bahamas', 'bahamas': 'the-bahamas',
  'czechia': 'czechia', 'czech republic': 'czechia', 'north macedonia': 'north-macedonia', 'macedonia': 'north-macedonia',
  'eswatini': 'eswatini', 'swaziland': 'eswatini', 'cabo verde': 'cabo-verde', 'cape verde': 'cabo-verde',
  'timor leste': 'timor-leste', 'east timor': 'timor-leste', 'brunei': 'brunei', 'moldova': 'moldova',
  'united states': 'united-states', 'united kingdom': 'united-kingdom', 'gaza strip': 'gaza-strip', 'west bank': 'west-bank',
  'serbia': 'serbia', 'montenegro': 'montenegro', 'kosovo': 'kosovo', 'micronesia': 'micronesia-federated-states-of',
};
// Aggregates and former states: skipped, never shown.
const SKIP = /^(world|others?|other countries|rest of world|former|eu 15|eu 25|ussr|union of soviet|yugoslavia|serbia and montenegro|czechoslovakia|german democratic|germany west|germany east|ec ?\d*|eu 12|caribbean|unknown|n\/a)/;
const known = new Set(entities.map((e) => e.id));
function placeOf(code, name) {
  const n = norm(name);
  if (SKIP.test(n)) return null;
  const id = NAMES[n] ?? byName.get(n) ?? (code === 'E4' || code === 'E2' ? 'european-union' : null) ?? byGec.get(String(code).toUpperCase()) ?? null;
  return id && known.has(id) ? id : null;
}

// ---- Read ----
const csv = await download();
const rl = readline.createInterface({ input: fs.createReadStream(csv, 'utf8'), crlfDelay: Infinity });
let head = null;
const commodityOf = new Map(); // description -> commodity config (or null)
const pick = (desc) => {
  if (!commodityOf.has(desc)) commodityOf.set(desc, COMMODITIES.find((c) => c.match.test(desc)) ?? null);
  return commodityOf.get(desc);
};
// cell: `${entity}|${commodity}|${year}` -> { attr -> { value, unit } }
const cells = new Map();
const unmatched = new Map();
const catalog = new Map(); // commodity id -> Set of "attribute (unit)"
let lines = 0, maxYear = 0;
for await (const line of rl) {
  if (!head) { head = splitLine(line.replace(/^﻿/, '')); continue; }
  lines++;
  const r = Object.fromEntries(splitLine(line).map((v, i) => [head[i], v]));
  const c = pick(r.Commodity_Description);
  if (!c) continue;
  const year = Number(r.Market_Year);
  if (year > maxYear) maxYear = year;
  const attr = r.Attribute_Description;
  if (!catalog.has(c.id)) catalog.set(c.id, new Set());
  catalog.get(c.id).add(`${attr} ${r.Unit_Description}`);
  // World totals: PSD's bulk file has no world rows, so add up every country row
  // (including places we don't map and USDA's "Others"), as PSD Online does.
  if (!/^world$/i.test(r.Country_Name.trim())) {
    const wk = `world|${c.id}|${year}`;
    if (!cells.has(wk)) cells.set(wk, {});
    const w = cells.get(wk);
    w[attr] = { value: (w[attr]?.value ?? 0) + Number(r.Value), unit: r.Unit_Description };
  }
  const id = placeOf(r.Country_Code, r.Country_Name);
  if (!id) { if (!SKIP.test(norm(r.Country_Name))) unmatched.set(`${r.Country_Code} ${r.Country_Name}`, (unmatched.get(`${r.Country_Code} ${r.Country_Name}`) ?? 0) + 1); continue; }
  const k = `${id}|${c.id}|${year}`;
  if (!cells.has(k)) cells.set(k, {});
  cells.get(k)[attr] = { value: Number(r.Value), unit: r.Unit_Description, month: r.Month, calYear: r.Calendar_Year };
}
console.log(`Read ${lines.toLocaleString('en-US')} rows; latest marketing year in file ${maxYear}.`);
if (lines < 100000) throw new Error(`Only ${lines} rows: the download looks wrong.`);

// Which marketing years to publish. PSD carries a projection for the marketing year
// that is just starting (and is revised monthly until it ends); we keep the three
// years before it, so a page never shows a forecast as a fact.
const CURRENT = Number(TODAY.slice(0, 4));
const LATEST = Math.min(maxYear, CURRENT - 1);
const years = Array.from({ length: YEARS_KEPT }, (_, i) => LATEST - i);
const periodOf = (y) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;

// Convert to metric tonnes. PSD units are written like "(1000 MT)", "(1000 60 KG BAGS)",
// "(1000 480 lb. Bales)", "(1000 MT CWE)".
function tonnes(v, unit) {
  const u = unit.toLowerCase();
  if (/60 kg bags/.test(u)) return v * 1000 * 0.06;
  if (/480 lb/.test(u)) return v * 1000 * 0.21772917;
  if (/1000 mt/.test(u)) return v * 1000;
  if (/^\(?mt\b/.test(u)) return v;
  return null;
}

const rows = new Map();
const push = (id, r) => { if (!rows.has(id)) rows.set(id, []); rows.get(id).push(r); };
let written = 0;
for (const [k, attrs] of cells) {
  const [id, cid, y] = k.split('|');
  const year = Number(y);
  if (!years.includes(year)) continue;
  const c = COMMODITIES.find((x) => x.id === cid);
  for (const m of MEASURES) {
    const attr = (c.attrs?.[m.id] ?? m.attrs).find((a) => attrs[a]);
    if (!attr) continue;
    const { value, unit } = attrs[attr];
    const t = tonnes(value, unit);
    if (t == null || !Number.isFinite(t)) continue;
    const v = Math.round(t);
    // A country with no production, trade or use of a crop is listed in PSD with zeros; skip them.
    if (v <= 0) continue;
    const row = {
      entity_id: id, field_key: fieldKey(c.id, m.id), value: v, value_num: v, unit: 'tonnes', period: periodOf(year),
      as_of: TODAY, source_id: SOURCE, license_id: LICENSE, method: year === LATEST ? 'estimate' : 'reported',
      note: `${c.label}, ${m.label.toLowerCase()} in marketing year ${periodOf(year)}${year === LATEST ? ' (USDA estimate, revised monthly until final)' : ''}. ${c.note ?? ''} USDA reports ${unit.replace(/[()]/g, '')} (attribute "${attr}"); converted to metric tonnes.`.replace(/\s+/g, ' ').trim(),
      retrieved_at: TODAY, release: `USDA FAS, Production, Supply and Distribution (PSD) database, ${c.psd}`, url: PAGE,
    };
    push(id, row);
    written++;
  }
}

// The year the section headline uses, so pages can say "in 2025/26".
for (const [id, list] of rows) {
  const p = periodOf(LATEST);
  if (!list.some((r) => r.period === p)) continue;
  list.push({ entity_id: id, field_key: 'agriculture.food_trade_year', value: p, value_num: null, unit: null, period: p, as_of: TODAY, source_id: SOURCE, license_id: LICENSE, method: 'reported',
    note: 'Latest marketing year with USDA estimates for this place. Marketing years start in the month the main harvest begins, which differs by crop and country.', retrieved_at: TODAY, release: 'USDA FAS, Production, Supply and Distribution (PSD) database', url: PAGE });
}
const out = writeObservations(SOURCE, rows, { preserve: ['retrieved_at', 'as_of'] });
writeJson(`datasets/${SOURCE}/unmatched.json`, {
  about: 'PSD country names not mapped to a Diplomatica place (and so not shown). Aggregates such as "Others" and former states are skipped on purpose. Rewritten on every refresh.',
  generated: TODAY,
  names: [...unmatched].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, rows: n })),
});
writeJson(`datasets/${SOURCE}/catalog.json`, {
  about: 'PSD attributes seen for each commodity we publish, with their units. Used to check the attribute names in scripts/refresh/usda-psd-commodities.mjs. Rewritten on every refresh.',
  generated: TODAY,
  latest_marketing_year: periodOf(LATEST),
  file_latest_marketing_year: periodOf(maxYear),
  commodities: Object.fromEntries([...catalog].map(([id, s]) => [id, [...s].sort()])),
});
const src = path.join(ROOT, 'datasets', SOURCE, 'source.json');
const meta = JSON.parse(fs.readFileSync(src, 'utf8'));
meta.last_checked = TODAY;
fs.writeFileSync(src, JSON.stringify(meta, null, 2) + '\n');
console.log(`usda-psd: ${out.entities} places, ${out.total} rows (${written} values), ${out.changed} changed; years ${years.map(periodOf).join(', ')}; ${unmatched.size} unmatched names.`);
