#!/usr/bin/env node
// Refreshes datasets/wb-wgi/ from the World Bank's Worldwide Governance Indicators
// (WGI), through the World Bank API (no key). Six dimensions of governance, each as
// the 0-100 governance score introduced in the 2025 methodology revision (comparable
// across countries and years). Keeps the latest three years per country.
//
// Licence: WGI is CC BY 4.0. The script reads each series' licence from the API
// metadata like the WDI refresh; anything not marked CC BY 4.0 is wdi-third-party.
//
//   npm run refresh:wgi     (run where api.worldbank.org is reachable, e.g. the Refresh data Action)
import { getJson, entityByIso3, writeObservations, writeJson, longDate, TODAY } from './lib.mjs';
import { licenseFromMeta, findMeta } from './worldbank.mjs';

const SOURCE = 'wb-wgi';
const YEARS = 3;
const FIRST_YEAR = 2015;
const LAST_YEAR = new Date().getUTCFullYear();

export const DIMENSIONS = [
  { d: 'VA', key: 'governance.voice_accountability', label: 'Voice and accountability', description: 'How far citizens can take part in choosing their government, and have freedom of expression, freedom of association and a free media.' },
  { d: 'PV', key: 'governance.political_stability', label: 'Political stability and absence of violence', description: 'How likely the government is to be destabilized or overthrown by unconstitutional or violent means, including political violence and terrorism.' },
  { d: 'GE', key: 'governance.government_effectiveness', label: 'Government effectiveness', description: 'The quality of public services and the civil service, how independent they are from political pressure, and how well policy is made, carried out and kept to.' },
  { d: 'RQ', key: 'governance.regulatory_quality', label: 'Regulatory quality', description: 'How well the government makes and enforces sound policies and regulations that permit and promote private sector development.' },
  { d: 'RL', key: 'governance.rule_of_law', label: 'Rule of law', description: 'How far people have confidence in and abide by the rules of society: contract enforcement, property rights, the police and the courts, and the likelihood of crime and violence.' },
  { d: 'CC', key: 'governance.control_of_corruption', label: 'Control of corruption', description: 'How far public power is exercised for private gain, including petty and grand corruption and capture of the state by elites and private interests.' },
];

// The API has used several codes for the same series; the first that returns data wins.
const candidates = (d) => [
  [`GOV_WGI_${d}.SC`, 3], [`GOV_WGI_${d}_SC`, 3], [`GOV_WGI_${d}.SC`, 2], [`GOV_WGI_${d}_SC`, 2],
];

async function fetchSeries(d) {
  for (const [code, source] of candidates(d)) {
    try {
      const body = await getJson(`https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&source=${source}&per_page=20000&date=${FIRST_YEAR}:${LAST_YEAR}`, { tries: 2 });
      if (!Array.isArray(body) || !Array.isArray(body[1]) || !body[1].some((r) => r.value != null)) continue;
      if (body[0].pages > 1) throw new Error(`${code}: more than one page`);
      return { code, source, rows: body[1], lastUpdated: body[0].lastupdated, name: body[1][0]?.indicator?.value ?? code };
    } catch (err) {
      console.warn(`${code} (source ${source}): ${err.message}`);
    }
  }
  throw new Error(`WGI ${d}: no API code returned data (${candidates(d).map((c) => c[0]).join(', ')})`);
}

async function fetchLicense(code, source) {
  try {
    const body = await getJson(`https://api.worldbank.org/v2/sources/${source}/series/${code}/metadata?format=json`, { tries: 2 });
    return findMeta(body, 'License_Type') ?? null;
  } catch { return null; }
}

const round1 = (n) => Math.round(n * 10) / 10;

export function rowsFor(dim, s, license) {
  const by = new Map();
  for (const r of s.rows) {
    if (r.value == null) continue;
    const id = entityByIso3.get(r.countryiso3code);
    if (!id) continue;
    if (!by.has(id)) by.set(id, new Map());
    by.get(id).set(String(r.date), r.value);
  }
  const out = [];
  for (const [id, years] of by) {
    for (const y of [...years.keys()].sort().reverse().slice(0, YEARS)) {
      const v = round1(years.get(y));
      out.push({
        entity_id: id, field_key: dim.key, value: v, value_num: v, unit: 'score (0-100)', period: y, as_of: s.lastUpdated ?? TODAY,
        source_id: SOURCE, license_id: license, method: 'estimate', retrieved_at: TODAY,
        note: null,
        release: `Worldwide Governance Indicators: ${dim.label}, governance score (${s.code})${s.lastUpdated ? `, released ${longDate(s.lastUpdated)}` : ''}`,
        url: 'https://www.worldbank.org/en/publication/worldwide-governance-indicators',
      });
    }
  }
  return out;
}

async function main() {
  const byEntity = new Map();
  const licenses = {};
  let updated = [];
  for (const dim of DIMENSIONS) {
    const s = await fetchSeries(dim.d);
    const type = await fetchLicense(s.code, s.source);
    // WGI is published under CC BY 4.0; an unreadable metadata entry falls back to the safe label.
    const license = licenseFromMeta(s.code, type);
    licenses[s.code] = { license_type: type, license_id: license, api_source: s.source };
    const rows = rowsFor(dim, s, license);
    for (const r of rows) { if (!byEntity.has(r.entity_id)) byEntity.set(r.entity_id, []); byEntity.get(r.entity_id).push(r); }
    if (s.lastUpdated) updated.push(s.lastUpdated);
    console.log(`${s.code.padEnd(16)} source ${s.source}  ${dim.key.padEnd(36)} ${String(rows.length).padStart(5)} rows  ${type ?? '(no licence metadata)'} -> ${license}`);
  }
  if (byEntity.size < 150) throw new Error(`only ${byEntity.size} places; not overwriting`);
  const res = writeObservations(SOURCE, byEntity);
  writeJson(`datasets/${SOURCE}/licenses.json`, { about: 'Licence of each WGI series as read from the World Bank metadata API on the last refresh.', checked: TODAY, series: licenses });
  writeJson(`datasets/${SOURCE}/fields.json`, DIMENSIONS.map((d, i) => ({
    key: d.key, order: 1 + i, aliases: [], category: 'governance', label: d.label,
    description: `${d.description} World Bank governance score from 0 (worst) to 100 (best), combining surveys of households and firms, expert assessments and NGO ratings; it carries a margin of error, so small gaps between countries are not meaningful.`,
    unit: 'score (0-100)', value_type: 'number', factbook_name: null, tier: 'free', rankable: true, higher_is: 'better',
  })));
  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE, publisher: 'World Bank', short_name: 'World Bank WGI',
    dataset: 'Worldwide Governance Indicators',
    url: 'https://www.worldbank.org/en/publication/worldwide-governance-indicators', license_id: 'cc-by-4.0',
    cadence: 'yearly; checked monthly by the Refresh data workflow', priority: 50, last_checked: TODAY,
    note: `Governance scores (0-100) from the 2025 methodology revision. Latest update seen: ${updated.sort().at(-1) ?? 'unknown'}. Citation: World Bank, Worldwide Governance Indicators (www.govindicators.org).`,
    refresh: 'npm run refresh:wgi',
  });
  console.log(`wb-wgi: ${res.total} rows for ${res.entities} places, ${res.changed} new or changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
