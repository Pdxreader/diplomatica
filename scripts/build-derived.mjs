#!/usr/bin/env node
// Builds the "diplomatica-derived" dataset: values Diplomatica calculates from
// other sources. It is the first dataset in the datasets/ slot and a working
// template for new ones (source.json + fields.json + observations.json).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { activePersonnel, expenditurePct } from './lib/military.mjs';
import { CONSCRIPTION, CONSCRIPTION_LABEL, CONSCRIPTION_UPDATE } from './lib/conscription.mjs';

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
  // The world's total area is mostly ocean, so its density uses land area only.
  const landText = e.id === 'world' && area?.value?.items?.find((i) => i.label === 'land')?.text;
  const sqkm = landText ? parseFloat(landText) * 1e6 : area?.value_num;
  if (pop?.value_num && sqkm) {
    const density = Math.round((pop.value_num / sqkm) * 10) / 10;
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
        ? `Population (${pop.source_id === 'un-wpp' ? 'UN World Population Prospects' : 'World Bank WDI'}, ${pop.period}) divided by ${landText ? 'land area (' : 'total area (land and water, '}CIA World Factbook final edition).`
        : landText ? 'Population divided by land area, both from the CIA World Factbook final edition.'
          : 'Population divided by total area (land and water), both from the CIA World Factbook final edition.',
      retrieved_at: RETRIEVED,
    });
  }
  // Active military personnel: the Factbook's text as a number, and per 1,000 people.
  const mil = get('military.personnel_strengths');
  const ap = activePersonnel(mil?.value?.text, e.id);
  if (ap) {
    const base = { entity_id: e.id, as_of: RETRIEVED, source_id: 'diplomatica-derived', license_id: 'cc0-1.0', method: 'derived', retrieved_at: RETRIEVED };
    const yr = String(mil.value.text.match(/\((20\d\d)\)\s*$/)?.[1] ?? mil.period ?? '2025');
    observations.push({ ...base, field_key: 'military.active_personnel', value: ap.value, value_num: ap.value, unit: 'people', period: yr,
      note: `Read from the CIA World Factbook final edition: "${mil.value.text.replace(/<[^>]+>/g, '').slice(0, 160)}"${ap.range ? ' (midpoint of the range given)' : ''}. Active forces only; reserves and paramilitary forces are not counted.` });
    if (pop?.value_num) {
      const per = Math.round((ap.value / pop.value_num) * 1000 * 10) / 10;
      observations.push({ ...base, field_key: 'military.active_personnel_per_1000', value: per, value_num: per, unit: 'per 1,000 people', period: yr,
        note: `Active military personnel (CIA World Factbook final edition) divided by population (${pop.source_id === 'cia-factbook-final' ? 'CIA World Factbook' : pop.source_id === 'un-wpp' ? 'UN World Population Prospects' : 'World Bank WDI'}, ${pop.period}).` });
    }
  }
  const dbase = { entity_id: e.id, as_of: RETRIEVED, source_id: 'diplomatica-derived', license_id: 'cc0-1.0', method: 'derived', retrieved_at: RETRIEVED };
  // Military spending, % of GDP: every year the Factbook gives (usually five), so pages can show the trend.
  for (const r of rows.filter((x) => x.field_key === 'military.expenditures')) {
    const x = expenditurePct(r.value?.text);
    if (!x) continue;
    observations.push({ ...dbase, field_key: 'military.expenditure_pct_gdp', value: x.value, value_num: x.value, unit: 'percent of GDP', period: x.year,
      note: `Read from the CIA World Factbook final edition: "${r.value.text}".` });
  }
  // Mandatory military service: coded by hand from the Factbook text (scripts/lib/conscription.mjs).
  const svc = get('military.service_age_and_obligation');
  const cs = CONSCRIPTION[e.id];
  if (svc && cs) {
    const upd = CONSCRIPTION_UPDATE[e.id];
    const yr = upd?.period ?? String(svc.value.text.match(/\((20\d\d)\)\s*$/)?.[1] ?? svc.period ?? '2025');
    const from = upd ? { release: upd.release, url: upd.url } : {};
    const note = upd?.note ?? `Classified by Diplomatica from the CIA World Factbook's "Military service age and obligation" text (final edition). See that field for ages and exceptions.`;
    observations.push({ ...dbase, field_key: 'military.conscription', value: { text: CONSCRIPTION_LABEL[cs[0]], code: cs[0] }, period: yr, note, ...from });
    if (cs[1] != null) observations.push({ ...dbase, field_key: 'military.conscription_months', value: cs[1], value_num: cs[1], unit: 'months', period: yr,
      note: upd ? note : `${note} The shortest standard conscript term the text gives.`, ...from });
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
  {
    key: 'military.active_personnel', aliases: [], category: 'military', label: 'Active military personnel',
    description: 'Active-duty members of the armed forces, as a number. Reserves and paramilitary forces are not counted.',
    unit: 'people', value_type: 'number', factbook_name: null, tier: 'free', rankable: true, higher_is: 'neutral',
  },
  {
    key: 'military.active_personnel_per_1000', aliases: [], category: 'military', label: 'Active military personnel per 1,000 people',
    description: 'Active-duty military personnel for every 1,000 people in the population.',
    unit: 'per 1,000 people', value_type: 'number', factbook_name: null, tier: 'free', rankable: true, higher_is: 'neutral',
  },
  {
    key: 'military.expenditure_pct_gdp', aliases: [], category: 'military', label: 'Military spending',
    description: 'Government spending on the armed forces as a share of gross domestic product, as estimated in the CIA World Factbook final edition.',
    unit: 'percent of GDP', value_type: 'number', factbook_name: null, tier: 'free', rankable: true, higher_is: 'neutral',
  },
  {
    key: 'military.conscription', aliases: [], category: 'military', label: 'Mandatory military service',
    description: 'Whether the country requires military service (conscription): compulsory, selective, in law but not enforced, or volunteers only.',
    unit: null, value_type: 'text', factbook_name: null, tier: 'free', rankable: false, higher_is: 'neutral',
  },
  {
    key: 'military.conscription_months', aliases: [], category: 'military', label: 'Length of mandatory military service',
    description: 'The standard conscript term in months, for countries with compulsory or selective military service (the shorter end where a range is given).',
    unit: 'months', value_type: 'number', factbook_name: null, tier: 'free', rankable: true, higher_is: 'neutral',
  },
], null, 1) + '\n');
fs.writeFileSync(path.join(OUT, 'observations.json'), JSON.stringify(observations) + '\n');
console.log(`diplomatica-derived: ${observations.length} observations`);
