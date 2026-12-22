#!/usr/bin/env node
// Imports the final CIA World Factbook edition (public domain, via the CC0
// factbook/factbook.json mirror) into Diplomatica's schema:
//
//   data/entities.json                                  entity table
//   datasets/cia-factbook/source.json                   source row
//   datasets/cia-factbook/fields.json                   field catalog rows from the Factbook
//   datasets/cia-factbook/observations/<entity>.json    observation rows
//
// Usage: node scripts/import-factbook.mjs [path-to-factbook.json-checkout]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanHtml, toPlain, slugify, parseQuantity, decodeEntities } from './lib/text.mjs';
import { CATEGORY_BY_SECTION, CURATED_FIELDS, FIELD_ALIASES, fieldKeyFor } from './lib/fields.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(process.argv[2] || process.env.FACTBOOK_DIR || path.join(ROOT, 'vendor/factbook.json'));
const DS = path.join(ROOT, 'datasets/cia-factbook');
const SOURCE_ID = 'cia-factbook-final';
// The Factbook's last published update before the CIA took it down on 4 February 2026.
const AS_OF = '2026-01';
const RETRIEVED = process.env.RETRIEVED_AT || new Date().toISOString().slice(0, 10);

const REGIONS = {
  'africa': 'Africa',
  'antarctica': 'Antarctica',
  'australia-oceania': 'Australia and Oceania',
  'central-america-n-caribbean': 'Central America and the Caribbean',
  'central-asia': 'Central Asia',
  'east-n-southeast-asia': 'East and Southeast Asia',
  'europe': 'Europe',
  'middle-east': 'Middle East',
  'north-america': 'North America',
  'oceans': 'Oceans',
  'south-america': 'South America',
  'south-asia': 'South Asia',
  'world': 'World',
};

// Names the source leaves empty, "none", or awkward for display.
const NAME_OVERRIDES = {
  ee: 'European Union', xx: 'World', oo: 'Southern Ocean', xo: 'Indian Ocean',
  xq: 'Arctic Ocean', zh: 'Atlantic Ocean', zn: 'Pacific Ocean',
  ct: 'Central African Republic', sh: 'Saint Helena, Ascension, and Tristan da Cunha',
  fm: 'Micronesia', ae: 'United Arab Emirates', io: 'British Indian Ocean Territory',
  cg: 'Democratic Republic of the Congo', cf: 'Republic of the Congo', dr: 'Dominican Republic',
  sv: 'Svalbard', gz: 'Gaza Strip', um: 'United States Pacific Island Wildlife Refuges',
};

// Spec kinds: sovereign, dependency, disputed, ocean, world, other.
const KIND_OVERRIDES = {
  ee: 'other', ay: 'other', xx: 'world', oo: 'ocean', xo: 'ocean', xq: 'ocean', zh: 'ocean', zn: 'ocean',
  gz: 'disputed', we: 'disputed', wi: 'disputed', pf: 'disputed', pg: 'disputed',
};

function readCommit(dir) {
  try {
    const head = fs.readFileSync(path.join(dir, '.git/HEAD'), 'utf8').trim();
    if (!head.startsWith('ref:')) return head;
    return fs.readFileSync(path.join(dir, '.git', head.slice(5)), 'utf8').trim();
  } catch { return 'unknown'; }
}

function readCodes() {
  const lines = fs.readFileSync(path.join(ROOT, 'data/codes/gec-iso.csv'), 'utf8').replace(/\r/g, '').trim().split('\n').slice(1);
  const map = {};
  for (const line of lines) {
    const [gec, iso2, iso3, m49] = line.split(',');
    map[gec] = { iso2: iso2 || null, iso3: iso3 || null, m49: m49 || null };
  }
  return map;
}

// One raw Factbook node becomes { text?, items?, note? }. Text is reduced HTML (<strong>, <em>, <br>).
function normalizeNode(node) {
  if (typeof node === 'string') return { text: cleanHtml(node) };
  const out = {};
  if (!node || typeof node !== 'object') return out;
  if (typeof node.text === 'string') out.text = cleanHtml(node.text);
  const items = [];
  for (const [k, v] of Object.entries(node)) {
    if (k === 'text') continue;
    if (k === 'note') {
      out.note = cleanHtml(typeof v === 'string' ? v : v?.text || '').replace(/^<strong>note:?\s*<\/strong>:?\s*/i, '');
      continue;
    }
    items.push({ label: decodeEntities(k.trim()), ...normalizeNode(v) });
  }
  if (items.length) out.items = items;
  return out;
}

// The headline text of a field: its own text, its "total" child, or its most recent year.
function headline(node) {
  if (!node) return null;
  if (typeof node === 'string') return node;
  if (typeof node.text === 'string') return node.text;
  const keys = Object.keys(node).filter((k) => k !== 'note');
  const total = keys.find((k) => /^total( population| emissions)?\s*$/i.test(k));
  if (total) return headline(node[total]);
  const yearly = keys.filter((k) => /\b(19|20)\d{2}\s*$/.test(k)).sort((a, b) => b.trim().slice(-4).localeCompare(a.trim().slice(-4)));
  if (yearly.length) return headline(node[yearly[0]]);
  if (keys.includes('name')) return headline(node.name);
  if (keys.length === 1) return headline(node[keys[0]]);
  return null;
}

// The latest year a field describes, from "(2024 est.)" or year-suffixed keys. Ignores far-future dates.
function latestPeriod(node) {
  const years = [];
  const walk = (n, k = '') => {
    const km = k.match(/\b((?:19|20)\d{2})\s*$/);
    if (km) years.push(+km[1]);
    if (typeof n === 'string') {
      for (const m of n.matchAll(/\((?:[^()]*?\b)?((?:19|20)\d{2})(?:\s*est\.?)?\)/g)) years.push(+m[1]);
    } else if (n && typeof n === 'object') {
      for (const [ck, cv] of Object.entries(n)) walk(cv, ck);
    }
  };
  walk(node);
  const valid = years.filter((y) => y <= 2026);
  return valid.length ? String(Math.max(...valid)) : null;
}

// If every sub-key of a field ends in a year, returns one part per year; otherwise null.
const YEAR_KEY = /\b((?:19|20)\d{2})\s*$/;
function splitYears(node) {
  if (!node || typeof node !== 'object' || typeof node.text === 'string') return null;
  const keys = Object.keys(node).filter((k) => k !== 'note');
  if (keys.length < 2 || !keys.every((k) => YEAR_KEY.test(k))) return null;
  const note = node.note ? normalizeNode({ text: '', note: node.note }).note : undefined;
  return keys.map((k) => ({ node: node[k], period: k.match(YEAR_KEY)[1], note }));
}

function entityName(gec, raw) {
  if (NAME_OVERRIDES[gec]) return NAME_OVERRIDES[gec];
  const t = raw?.Government?.['Country name']?.['conventional short form']?.text;
  return toPlain(cleanHtml(t || gec.toUpperCase())).replace(/\s*\(.*\)$/, '');
}

function entityKind(gec, raw) {
  if (KIND_OVERRIDES[gec]) return KIND_OVERRIDES[gec];
  if (raw?.Government?.['Dependency status']) return 'dependency';
  const gt = toPlain(cleanHtml(raw?.Government?.['Government type']?.text || '')).toLowerCase();
  if (!gt || gt === 'none' || /territory|administered|dependency|overseas/.test(gt)) return 'dependency';
  return 'sovereign';
}

function parseCoords(s) {
  const m = s?.match(/(\d+)\s+(\d+)\s*([NS]),?\s*(\d+)\s+(\d+)\s*([EW])/);
  if (!m) return null;
  const lat = (+m[1] + +m[2] / 60) * (m[3] === 'S' ? -1 : 1);
  const lon = (+m[4] + +m[5] / 60) * (m[6] === 'W' ? -1 : 1);
  return [Math.round(lat * 100) / 100, Math.round(lon * 100) / 100];
}

const plain = (t) => (t ? toPlain(cleanHtml(t)) : null);

function main() {
  if (!fs.existsSync(SRC)) {
    console.error(`Factbook source not found at ${SRC}. Run npm run fetch:factbook first.`);
    process.exit(1);
  }
  const commit = process.env.FACTBOOK_COMMIT || readCommit(SRC);
  const codes = readCodes();
  fs.rmSync(path.join(DS, 'observations'), { recursive: true, force: true });
  fs.mkdirSync(path.join(DS, 'observations'), { recursive: true });

  const entities = [];
  const catalog = new Map();
  // Capitals the final Factbook edition does not have: a later move, or (Burma) an older one it left out (evidence in datasets/checked-corrections).
  const CAPITAL_NOW = { 'equatorial-guinea': 'Ciudad de la Paz', burma: 'Nay Pyi Taw' };
  // Countries renamed since the last Factbook edition (null: no long name). The id, and so
  // every URL, stays as it was; names in other languages are in src/i18n/names.js.
  const NAME_NOW = { nauru: { name: 'Naoero', former: 'Nauru', official: 'Republic of Naoero', local: 'Naoero' }, 'new-caledonia': { official: null } };
  const usedSlugs = new Set();
  let obsCount = 0;
  let order = 0;

  for (const regionDir of Object.keys(REGIONS)) {
    const dir = path.join(SRC, regionDir);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
      const gec = file.slice(0, -5);
      const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
      const name = entityName(gec, raw);
      let id = slugify(name);
      if (usedSlugs.has(id)) id = `${id}-${gec}`;
      usedSlugs.add(id);

      const c = codes[gec] || {};
      const cn = raw?.Government?.['Country name'] || {};
      const official = plain(cn['conventional long form']?.text);
      const local = plain(cn['local short form']?.text);
      entities.push({
        id,
        iso2: c.iso2 ?? null,
        iso3: c.iso3 ?? null,
        iso_num: c.m49 ?? null,
        m49: c.m49 ?? null,
        gec: gec.toUpperCase(),
        name: NAME_NOW[id]?.name ?? name,
        ...(NAME_NOW[id]?.former ? { former_name: NAME_NOW[id].former } : {}),
        name_official: NAME_NOW[id]?.official !== undefined ? NAME_NOW[id].official : official && official !== 'none' ? official : null,
        name_local: NAME_NOW[id]?.local ?? (local && local !== 'none' ? local : null),
        kind: entityKind(gec, raw),
        parent_id: null,
        region: REGIONS[regionDir],
        region_id: regionDir,
        subregion: null,
        capital: (CAPITAL_NOW[id] ?? plain(raw?.Government?.Capital?.name?.text)?.split(/[;\n]/)[0].trim()) || null,
        centroid: parseCoords(plain(raw?.Geography?.['Geographic coordinates']?.text)),
        bbox: null,
      });

      const rows = [];
      for (const [sectionTitle, fields] of Object.entries(raw)) {
        const category = CATEGORY_BY_SECTION[sectionTitle] || slugify(sectionTitle).replace(/-/g, '_');
        for (const [label, node] of Object.entries(fields || {})) {
          const key = fieldKeyFor(category, label);
          const curated = CURATED_FIELDS[key];
          const whole = normalizeNode(node);
          if (!catalog.has(key)) {
            catalog.set(key, {
              key,
              aliases: FIELD_ALIASES[key] ?? [],
              category,
              label: curated?.label || decodeEntities(label.trim()),
              description: curated?.description || null,
              unit: curated?.unit || null,
              value_type: whole.items ? 'object' : 'text',
              factbook_name: decodeEntities(label.trim()),
              tier: 'free',
              rankable: Boolean(curated?.rankable),
              higher_is: curated?.higher_is || 'neutral',
              order: order++,
              count: 0,
            });
          }
          const f = catalog.get(key);
          f.count += 1;
          // A value holding several years ("... 2024", "... 2023") becomes one observation per year.
          const parts = splitYears(node) ?? [{ node, period: latestPeriod(node) }];
          for (const part of parts) {
            const value = normalizeNode(part.node);
            if (part.note) value.note = part.note;
            if (value.items) f.value_type = 'object';
            const head = plain(headline(part.node));
            const q = head ? parseQuantity(head) : { value: null, unit: null };
            rows.push({
              entity_id: id,
              field_key: key,
              value,
              value_num: Number.isFinite(q.value) ? q.value : null,
              value_text: head,
              unit: curated?.unit || q.unit || null,
              period: part.period,
              as_of: AS_OF,
              source_id: SOURCE_ID,
              license_id: 'public-domain-us-gov',
              method: 'factbook_final',
              note: null,
              retrieved_at: RETRIEVED,
            });
          }
        }
      }
      obsCount += rows.length;
      fs.writeFileSync(path.join(DS, 'observations', `${id}.json`), JSON.stringify(rows));
    }
  }

  entities.sort((a, b) => a.name.replace(/^The\s+/i, '').localeCompare(b.name.replace(/^The\s+/i, '')));
  fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'data/entities.json'), JSON.stringify(entities, null, 1) + '\n');
  const fields = [...catalog.values()];
  fs.writeFileSync(path.join(DS, 'fields.json'), JSON.stringify(fields, null, 1) + '\n');
  fs.writeFileSync(path.join(DS, 'source.json'), JSON.stringify({
    id: SOURCE_ID,
    publisher: 'Central Intelligence Agency',
    dataset: 'The World Factbook (final edition)',
    url: 'https://github.com/factbook/factbook.json',
    license_id: 'public-domain-us-gov',
    cadence: 'frozen',
    priority: 10,
    last_checked: RETRIEVED,
    mirror_commit: commit,
    note: 'The CIA discontinued The World Factbook on 4 February 2026. These are its final published values, most of them estimates for 2023 to 2025.',
  }, null, 2) + '\n');
  console.log(`Imported ${entities.length} entities, ${fields.length} fields, ${obsCount} observations from ${SRC} @ ${commit.slice(0, 7)}`);
}

main();
