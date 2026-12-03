#!/usr/bin/env node
// Refreshes datasets/wb-wdi/ from the World Bank's World Development Indicators
// API (https://api.worldbank.org/v2, no key needed). One request per indicator
// covers every economy. Keeps the latest three years with data for each
// country, one observation row per year.
//
// Licensing: WDI is CC BY 4.0, but some series are compiled by third parties
// with their own terms (IMF, ITU, SIPRI, UN IGME). Those rows carry the
// "wdi-third-party" license: shown on the site, kept out of paid bulk files.
//
//   npm run refresh:wb            (run where api.worldbank.org is reachable,
//                                  e.g. the "Refresh data" GitHub Action)

import { getJson, entityByIso3, writeObservations, writeJson, longDate, TODAY } from './lib.mjs';

const SOURCE = 'wb-wdi';
const YEARS = 3;
const FIRST_YEAR = 2015;
const LAST_YEAR = new Date().getUTCFullYear();

// key: field key (reused from the Factbook catalog where it measures the same thing).
// scale: multiply the API value. skipZero: drop values that round to 0. digits: rounding. method: reported | estimate.
// license: cc-by-4.0 unless the series comes from a third party with its own terms.
export const INDICATORS = [
  { code: 'SP.POP.TOTL', name: 'Population, total', key: 'people.population', unit: 'people', digits: 0, method: 'estimate', from: 'World Bank staff estimates from UN World Population Prospects and national statistical offices' },
  { code: 'SP.POP.GROW', name: 'Population growth (annual %)', key: 'people.population_growth', unit: 'percent', digits: 2, method: 'estimate', from: 'World Bank staff estimates from UN World Population Prospects' },
  { code: 'SP.DYN.LE00.IN', name: 'Life expectancy at birth, total (years)', key: 'people.life_expectancy', unit: 'years', digits: 1, method: 'estimate', from: 'UN DESA Population Division, World Population Prospects, and national statistical offices' },
  { code: 'SP.DYN.CBRT.IN', name: 'Birth rate, crude (per 1,000 people)', key: 'people.birth_rate', unit: 'births per 1,000 people', digits: 1, method: 'estimate', from: 'UN DESA Population Division, World Population Prospects, and national statistical offices' },
  { code: 'SP.DYN.CDRT.IN', name: 'Death rate, crude (per 1,000 people)', key: 'people.death_rate', unit: 'deaths per 1,000 people', digits: 1, method: 'estimate', from: 'UN DESA Population Division, World Population Prospects, and national statistical offices' },
  { code: 'SP.DYN.TFRT.IN', name: 'Fertility rate, total (births per woman)', key: 'people.fertility_rate', unit: 'children per woman', digits: 2, method: 'estimate', from: 'UN DESA Population Division, World Population Prospects, and national statistical offices' },
  { code: 'SP.DYN.IMRT.IN', name: 'Mortality rate, infant (per 1,000 live births)', key: 'people.infant_mortality', unit: 'deaths per 1,000 live births', digits: 1, method: 'estimate', license: 'wdi-third-party', from: 'UN Inter-agency Group for Child Mortality Estimation (UNICEF, WHO, World Bank, UN DESA)' },
  { code: 'NY.GDP.MKTP.CD', name: 'GDP (current US$)', key: 'economy.gdp_nominal', unit: 'USD', digits: 0, method: 'reported', from: 'World Bank and OECD national accounts data', note: 'Current US dollars at official exchange rates.' },
  { code: 'NY.GDP.PCAP.CD', name: 'GDP per capita (current US$)', key: 'economy.gdp_per_capita_nominal', unit: 'USD', digits: 0, method: 'reported', from: 'World Bank and OECD national accounts data', note: 'Current US dollars at official exchange rates.' },
  { code: 'NY.GDP.MKTP.PP.KD', name: 'GDP, PPP (constant 2021 international $)', key: 'economy.gdp_ppp', unit: 'USD', digits: 0, method: 'reported', from: 'World Bank International Comparison Program and national accounts data', note: 'Constant 2021 international dollars (purchasing power parity).' },
  { code: 'NY.GDP.PCAP.PP.KD', name: 'GDP per capita, PPP (constant 2021 international $)', key: 'economy.gdp_per_capita_ppp', unit: 'USD', digits: 0, method: 'reported', from: 'World Bank International Comparison Program and national accounts data', note: 'Constant 2021 international dollars (purchasing power parity).' },
  { code: 'NY.GDP.MKTP.KD.ZG', name: 'GDP growth (annual %)', key: 'economy.gdp_growth_real', unit: 'percent', digits: 1, method: 'reported', from: 'World Bank and OECD national accounts data' },
  { code: 'FP.CPI.TOTL.ZG', name: 'Inflation, consumer prices (annual %)', key: 'economy.inflation_cpi', unit: 'percent', digits: 1, method: 'reported', license: 'wdi-third-party', from: 'International Monetary Fund, International Financial Statistics' },
  { code: 'SL.UEM.TOTL.ZS', name: 'Unemployment, total (% of total labor force) (modeled ILO estimate)', key: 'economy.unemployment_rate', unit: 'percent', digits: 1, method: 'estimate', from: 'International Labour Organization, ILO modelled estimates (ILOSTAT)', note: 'Share of the labour force aged 15 and over, ILO modelled estimate.' },
  { code: 'SL.TLF.CACT.ZS', name: 'Labor force participation rate, total (% of total population ages 15+) (modeled ILO estimate)', key: 'economy.labor_force_participation', unit: 'percent', digits: 1, method: 'estimate', from: 'International Labour Organization, ILO modelled estimates (ILOSTAT)', note: 'Share of the population aged 15 and over, ILO modelled estimate.' },
  { code: 'SL.TLF.TOTL.IN', name: 'Labor force, total', key: 'economy.labor_force', unit: 'people', digits: 0, method: 'estimate', from: 'International Labour Organization, ILO modelled estimates (ILOSTAT), and UN World Population Prospects' },
  { code: 'SI.POV.GINI', name: 'Gini index', key: 'economy.gini_index', unit: null, digits: 1, method: 'reported', from: 'World Bank Poverty and Inequality Platform' },
  { code: 'SI.POV.NAHC', name: 'Poverty headcount ratio at national poverty lines (% of population)', key: 'economy.poverty_rate', unit: 'percent', digits: 1, method: 'reported', from: 'World Bank Poverty and Inequality Platform, from national poverty lines', note: 'Share of the population below the national poverty line.' },
  { code: 'NE.EXP.GNFS.CD', name: 'Exports of goods and services (current US$)', key: 'economy.exports', unit: 'USD', digits: 0, method: 'reported', from: 'World Bank and OECD national accounts data', note: 'Exports of goods and services, current US dollars.' },
  { code: 'NE.IMP.GNFS.CD', name: 'Imports of goods and services (current US$)', key: 'economy.imports', unit: 'USD', digits: 0, method: 'reported', from: 'World Bank and OECD national accounts data', note: 'Imports of goods and services, current US dollars.' },
  { code: 'FI.RES.TOTL.CD', name: 'Total reserves (includes gold, current US$)', key: 'economy.fx_reserves', unit: 'USD', digits: 0, method: 'reported', license: 'wdi-third-party', from: 'International Monetary Fund, International Financial Statistics', note: 'Total reserves including gold, current US dollars.' },
  { code: 'EN.GHG.CO2.MT.CE.AR5', name: 'Carbon dioxide (CO2) emissions excluding LULUCF (Mt CO2e)', key: 'environment.co2_emissions', unit: 'metric tonnes', scale: 1e6, digits: 0, skipZero: true, method: 'estimate', from: 'European Commission JRC, EDGAR (Emissions Database for Global Atmospheric Research)', note: 'Total CO2 emissions excluding land use, land-use change and forestry.' },
  { code: 'EG.ELC.ACCS.ZS', name: 'Access to electricity (% of population)', key: 'energy.electricity_access', unit: 'percent of population', digits: 1, method: 'estimate', from: 'World Bank, Sustainable Energy for All (SDG 7 tracking)' },
  { code: 'IT.NET.USER.ZS', name: 'Individuals using the Internet (% of population)', key: 'communications.internet_users', unit: 'percent of population', digits: 1, method: 'estimate', license: 'wdi-third-party', from: 'International Telecommunication Union, World Telecommunication/ICT Indicators Database' },
  { code: 'MS.MIL.XPND.GD.ZS', name: 'Military expenditure (% of GDP)', key: 'military.expenditures', unit: 'percent of GDP', digits: 1, method: 'estimate', license: 'wdi-third-party', from: 'Stockholm International Peace Research Institute (SIPRI), Military Expenditure Database' },
];

const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

export function rowsFor(ind, apiRows, lastUpdated) {
  const byEntity = new Map();
  for (const r of apiRows) {
    if (r.value == null) continue;
    const entityId = entityByIso3.get(r.countryiso3code);
    if (!entityId) continue; // regional aggregates, PSE, economies without a page
    if (!byEntity.has(entityId)) byEntity.set(entityId, []);
    byEntity.get(entityId).push(r);
  }
  const out = [];
  for (const [entityId, rows] of byEntity) {
    rows.sort((a, b) => Number(b.date) - Number(a.date));
    for (const r of rows.slice(0, YEARS)) {
      const v = round(r.value * (ind.scale ?? 1), ind.digits);
      if (v === 0 && ind.skipZero) continue; // below the series' precision (tiny islands), not a real zero
      out.push({
        entity_id: entityId,
        field_key: ind.key,
        value: v,
        value_num: v,
        unit: ind.unit,
        period: String(r.date),
        as_of: lastUpdated,
        source_id: SOURCE,
        license_id: ind.license ?? 'cc-by-4.0',
        method: ind.method,
        note: [ind.note, `Compiled by the World Bank from ${ind.from}. Indicator ${ind.code}.`].filter(Boolean).join(' '),
        retrieved_at: TODAY,
        release: `World Development Indicators: ${ind.name} (${ind.code}), released ${longDate(lastUpdated)}`,
        url: `https://data.worldbank.org/indicator/${ind.code}`,
      });
    }
  }
  return out;
}

async function fetchIndicator(code) {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&source=2&per_page=20000&date=${FIRST_YEAR}:${LAST_YEAR}`;
  const body = await getJson(url);
  if (!Array.isArray(body) || !Array.isArray(body[1])) throw new Error(`${code}: unexpected response ${JSON.stringify(body).slice(0, 200)}`);
  const [meta, rows] = body;
  if (meta.pages > 1) throw new Error(`${code}: more than one page (${meta.total} rows); raise per_page`);
  return { rows, lastUpdated: meta.lastupdated };
}

async function main() {
  const byEntity = new Map();
  const updates = new Set();
  for (const ind of INDICATORS) {
    const { rows, lastUpdated } = await fetchIndicator(ind.code);
    updates.add(lastUpdated);
    const out = rowsFor(ind, rows, lastUpdated);
    console.log(`${ind.code.padEnd(22)} ${ind.key.padEnd(36)} ${String(out.length).padStart(5)} rows, updated ${lastUpdated}`);
    for (const r of out) {
      if (!byEntity.has(r.entity_id)) byEntity.set(r.entity_id, []);
      byEntity.get(r.entity_id).push(r);
    }
  }
  const res = writeObservations(SOURCE, byEntity);
  writeJson(`datasets/${SOURCE}/source.json`, {
    id: SOURCE,
    publisher: 'World Bank',
    dataset: 'World Development Indicators',
    url: 'https://datacatalog.worldbank.org/search/dataset/0037712/World-Development-Indicators',
    license_id: 'cc-by-4.0',
    cadence: 'several updates a year; checked monthly by the Refresh data workflow',
    priority: 50,
    last_checked: TODAY,
    short_name: 'World Bank',
    note: `Latest WDI update seen: ${[...updates].sort().at(-1)}. Series compiled by third parties (IMF, ITU, SIPRI, UN IGME) carry the wdi-third-party license.`,
    refresh: 'npm run refresh:wb',
  });
  console.log(`wb-wdi: ${res.total} rows for ${res.entities} entities, ${res.changed} new or changed`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
