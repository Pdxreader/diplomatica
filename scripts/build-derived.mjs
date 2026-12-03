#!/usr/bin/env node
// Builds the "diplomatica-derived" dataset: values Diplomatica calculates from
// other sources. It is the first dataset in the datasets/ slot and a working
// template for new ones (source.json + fields.json + observations.json).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'datasets/diplomatica-derived');
const entities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/entities.json'), 'utf8'));
const obsDir = path.join(ROOT, 'datasets/cia-factbook/observations');
const RETRIEVED = process.env.RETRIEVED_AT || new Date().toISOString().slice(0, 10);

const observations = [];
for (const e of entities) {
  const rows = JSON.parse(fs.readFileSync(path.join(obsDir, `${e.id}.json`), 'utf8'));
  const get = (k) => rows.find((r) => r.field_key === k);
  // Freshest population: the World Bank's when it is as new as the Factbook's.
  // (World Bank first, then UN WPP for places the World Bank skips.)
  const latestPop = (dir) => {
    const f = path.join(ROOT, 'datasets', dir, 'observations', `${e.id}.json`);
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).filter((r) => r.field_key === 'people.population').sort((a, b) => b.period.localeCompare(a.period))[0] ?? null : null;
  };
  const wbPop = latestPop('wb-wdi') ?? latestPop('un-wpp');
  const fbPop = get('people.population');
  const pop = wbPop && (!fbPop || wbPop.period >= String(fbPop.period)) ? wbPop : fbPop;
  const area = get('geography.area');
  if (pop?.value_num && area?.value_num) {
    const density = Math.round((pop.value_num / area.value_num) * 10) / 10;
    observations.push({
      entity_id: e.id,
      field_key: 'derived.population_density',
      value: density,
      value_num: density,
      unit: 'people per sq km',
      period: pop.period,
      as_of: RETRIEVED,
      source_id: 'diplomatica-derived',
      license_id: 'cc0-1.0',
      method: 'derived',
      note: pop === wbPop
        ? `Population (${pop.source_id === 'un-wpp' ? 'UN World Population Prospects' : 'World Bank WDI'}, ${pop.period}) divided by total area (land and water, CIA World Factbook final edition).`
        : 'Population divided by total area (land and water), both from the CIA World Factbook final edition.',
      retrieved_at: RETRIEVED,
    });
  }
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'source.json'), JSON.stringify({
  id: 'diplomatica-derived',
  publisher: 'Diplomatica',
  dataset: 'Diplomatica derived indicators',
  url: 'https://diplomatica.io/sources/#diplomatica-derived',
  license_id: 'cc0-1.0',
  cadence: 'on every build',
  priority: 20,
  last_checked: RETRIEVED,
}, null, 2) + '\n');
fs.writeFileSync(path.join(OUT, 'fields.json'), JSON.stringify([
  {
    key: 'derived.population_density',
    aliases: [],
    category: 'derived',
    label: 'Population density',
    description: 'People per square kilometre of total area.',
    unit: 'people per sq km',
    value_type: 'number',
    factbook_name: null,
    tier: 'free',
    rankable: true,
    higher_is: 'neutral',
  },
], null, 1) + '\n');
fs.writeFileSync(path.join(OUT, 'observations.json'), JSON.stringify(observations) + '\n');
console.log(`diplomatica-derived: ${observations.length} observations`);
