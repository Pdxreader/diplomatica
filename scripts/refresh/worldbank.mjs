#!/usr/bin/env node
// Refreshes datasets/wb-wdi/ from the World Bank's World Development Indicators
// API (https://api.worldbank.org/v2, no key needed). One request per indicator
// covers every economy. Keeps the latest three years with data for each
// country, one observation row per year.
//
// These are the World Bank series among the 40 launch refresh indicators in the
// data scope spec (Part 3), mapped onto the site's existing field keys.
//
// Licensing: WDI is CC BY 4.0 overall, but some series are compiled by third
// parties with their own terms (IMF, ITU, SIPRI, UN IGME ...). The script reads
// each series' license from the WDI metadata API on every run. Anything the
// metadata does not mark CC BY 4.0, or that we know comes from ITU, carries
// "wdi-third-party": shown on the site, kept out of paid files by the export gate.
// If the metadata can't be read, the series is treated as third-party.
//
// Fresh values that differ by more than 25% from the Factbook value for the same
// period are flagged in datasets/wb-wdi/review.json (see lib.mjs).
//
//   npm run refresh:wb            (run where api.worldbank.org is reachable,
//                                  e.g. the "Refresh data" GitHub Action)

import fs from 'node:fs';
import path from 'node:path';
import { getJson, entityByIso3, writeObservations, writeJson, longDate, TODAY, ROOT, flagDisagreements, writeReview } from './lib.mjs';

const SOURCE = 'wb-wdi';
const YEARS = 3;
const FIRST_YEAR = 2015;
const LAST_YEAR = new Date().getUTCFullYear();

// key: field key (reused from the Factbook catalog where it measures the same thing).
// scale: multiply the API value. skipZero: drop values that round to 0. range: drop values outside it (Somalia's debt
// arrives as 345,063% of GDP). skip: single years known to be wrong (Lesotho's 2020 debt, 3% after 32% in 2019). digits: rounding. method: reported | estimate.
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
  { code: 'EG.ELC.ACCS.ZS', name: 'Access to electricity (% of population)', key: 'energy.electricity_access', unit: 'percent of population', digits: 1, method: 'estimate', from: 'World Bank, Sustainable Energy for All (SDG 7 tracking)' },
  { code: 'IT.NET.USER.ZS', name: 'Individuals using the Internet (% of population)', key: 'communications.internet_users', unit: 'percent of population', digits: 1, method: 'estimate', license: 'wdi-third-party', from: 'International Telecommunication Union, World Telecommunication/ICT Indicators Database' },
  { code: 'MS.MIL.XPND.GD.ZS', name: 'Military expenditure (% of GDP)', key: 'military.expenditures', unit: 'percent of GDP', digits: 1, method: 'estimate', license: 'wdi-third-party', from: 'Stockholm International Peace Research Institute (SIPRI), Military Expenditure Database' },
  // Added for the 40 launch refresh indicators (data scope spec, Part 3).
  { code: 'SM.POP.NETM', name: 'Net migration', key: 'people.net_migration', noWorld: true, unit: 'people', digits: 0, method: 'estimate', from: 'UN DESA Population Division, World Population Prospects' },
  { code: 'SH.STA.MMRT', name: 'Maternal mortality ratio (modeled estimate, per 100,000 live births)', key: 'people.maternal_mortality', unit: 'deaths per 100,000 live births', digits: 0, method: 'estimate', from: 'UN Maternal Mortality Estimation Inter-agency Group (WHO, UNICEF, UNFPA, World Bank, UN DESA)' },
  { code: 'SH.H2O.BASW.ZS', name: 'People using at least basic drinking water services (% of population)', key: 'people.drinking_water', unit: 'percent of population', digits: 1, method: 'estimate', from: 'WHO/UNICEF Joint Monitoring Programme for Water Supply, Sanitation and Hygiene' },
  { code: 'SI.POV.DDAY', name: 'Poverty headcount ratio at the international poverty line (2021 PPP) (% of population)', key: 'economy.extreme_poverty', unit: 'percent', digits: 1, method: 'reported', from: 'World Bank Poverty and Inequality Platform' },
  { code: 'BN.CAB.XOKA.CD', name: 'Current account balance (BoP, current US$)', key: 'economy.current_account_balance', unit: 'USD', digits: 0, method: 'reported', from: 'International Monetary Fund, Balance of Payments Statistics', note: 'Balance of payments: net trade in goods and services plus net primary and secondary income, current US dollars.' },
  { code: 'GC.DOD.TOTL.GD.ZS', name: 'Central government debt, total (% of GDP)', key: 'economy.public_debt', unit: 'percent of GDP', digits: 1, method: 'reported', from: 'International Monetary Fund, Government Finance Statistics', note: 'Central government debt only.', range: [0, 400], skip: { lesotho: ['2020'] } },
  { code: 'DT.DOD.DECT.CD', name: 'External debt stocks, total (DOD, current US$)', key: 'economy.debt_external', unit: 'USD', digits: 0, method: 'reported', from: 'World Bank International Debt Statistics', note: 'Total external debt stocks at face value, current US dollars. Covers low- and middle-income countries only. The CIA World Factbook used a different measure (often the present value of external debt), so its figures are not directly comparable.' },
  { code: 'BX.TRF.PWKR.DT.GD.ZS', name: 'Personal remittances, received (% of GDP)', key: 'economy.remittances', unit: 'percent of GDP', digits: 1, method: 'reported', from: 'World Bank staff estimates based on IMF balance of payments data' },
  { code: 'AG.LND.FRST.ZS', name: 'Forest area (% of land area)', key: 'environment.forest_area', unit: 'percent of land area', digits: 1, method: 'estimate', from: 'Food and Agriculture Organization, Global Forest Resources Assessment' },
  { code: 'EN.GHG.ALL.MT.CE.AR5', name: 'Total greenhouse gas emissions excluding LULUCF (Mt CO2e)', key: 'environment.ghg_emissions', unit: 'million tonnes CO2e', digits: 1, skipZero: true, method: 'estimate', from: 'European Commission JRC, EDGAR (Emissions Database for Global Atmospheric Research), total GHG', note: 'All greenhouse gases in CO2 equivalent (AR5 weights), excluding land use, land-use change and forestry.' },
];


// Series from ITU, which licenses its data separately. Always third-party, even if
// the WDI metadata says otherwise (data scope spec, Part 3).
export const ALWAYS_THIRD_PARTY = new Set(['IT.NET.USER.ZS', 'IT.CEL.SETS', 'IT.CEL.SETS.P2']);

const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const num = (n, d) => round(n, d).toLocaleString('en-US', { maximumFractionDigits: d });
export const big = (n) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `${num(n / 1e9, 2)} billion`;
  if (a >= 1e6) return `${num(n / 1e6, 1)} million`;
  return num(n, 0);
};

// Fields the Factbook printed as several labelled lines. Each part is its own WDI
// series; one row per year holds all parts, in the Factbook's shape, so pages,
// share bars and the API read them the same way. `num` names the part that is
// the row's value_num (and so what rankings and the 25% check compare).
export const COMPOSITES = [
  { key: 'people.urbanization', unit: 'percent', method: 'estimate', num: 'urban population', from: 'UN DESA Population Division, World Urbanization Prospects',
    parts: [
      { label: 'urban population', code: 'SP.URB.TOTL.IN.ZS', digits: 1, fmt: (v) => `${v}% of total population` },
      { label: 'rate of urbanization', code: 'SP.URB.GROW', digits: 2, fmt: (v) => `${v}% annual rate of change` },
    ] },
  { key: 'people.literacy', unit: 'percent', method: 'estimate', num: 'total population', from: 'UNESCO Institute for Statistics', note: 'Adults aged 15 and over who can read and write.',
    parts: [
      { label: 'total population', code: 'SE.ADT.LITR.ZS', digits: 1, fmt: (v) => `${v}%` },
      { label: 'male', code: 'SE.ADT.LITR.MA.ZS', digits: 1, fmt: (v) => `${v}%` },
      { label: 'female', code: 'SE.ADT.LITR.FE.ZS', digits: 1, fmt: (v) => `${v}%` },
    ] },
  { key: 'people.health_expenditure', unit: 'percent of GDP', method: 'estimate', num: 'Health expenditure (as % of GDP)', from: 'WHO Global Health Expenditure Database',
    parts: [{ label: 'Health expenditure (as % of GDP)', code: 'SH.XPD.CHEX.GD.ZS', digits: 1, fmt: (v) => `${v}% of GDP` }] },
  { key: 'people.education_expenditure', unit: 'percent of GDP', method: 'reported', num: 'Education expenditure (% GDP)', from: 'UNESCO Institute for Statistics',
    parts: [{ label: 'Education expenditure (% GDP)', code: 'SE.XPD.TOTL.GD.ZS', digits: 1, fmt: (v) => `${v}% of GDP` }] },
  { key: 'economy.gdp_by_sector', unit: 'percent of GDP', method: 'reported', num: null, needs: 'agriculture', from: 'World Bank and OECD national accounts data', note: 'Value added by sector as a share of GDP; shares may not add to 100% because of taxes, subsidies and statistical discrepancies.',
    parts: [
      { label: 'agriculture', code: 'NV.AGR.TOTL.ZS', digits: 1, fmt: (v) => `${v}%` },
      { label: 'industry', code: 'NV.IND.TOTL.ZS', digits: 1, fmt: (v) => `${v}%` },
      { label: 'services', code: 'NV.SRV.TOTL.ZS', digits: 1, fmt: (v) => `${v}%` },
    ] },
  { key: 'communications.mobile_phones', unit: 'subscriptions per 100 people', method: 'reported', num: 'subscriptions per 100 inhabitants', from: 'International Telecommunication Union, World Telecommunication/ICT Indicators Database',
    parts: [
      { label: 'total subscriptions', code: 'IT.CEL.SETS', digits: 0, fmt: big },
      { label: 'subscriptions per 100 inhabitants', code: 'IT.CEL.SETS.P2', digits: 0, fmt: (v) => num(v, 0) },
    ] },
];

// The official exchange rate keeps the Factbook's "<currency> per US dollar" line,
// which the site reads as the currency name. Places without that line are skipped.
export const EXCHANGE = { key: 'economy.exchange_rates', code: 'PA.NUS.FCRF', name: 'Official exchange rate (LCU per US$, period average)', digits: 3, method: 'reported', from: 'International Monetary Fund, International Financial Statistics' };

export const ALL_CODES = [...INDICATORS.map((i) => i.code), ...COMPOSITES.flatMap((c) => c.parts.map((p) => p.code)), EXCHANGE.code];

// License from the WDI metadata's License_Type ("CC BY-4.0", "Custom" ...).
export function licenseFromMeta(code, licenseType) {
  if (ALWAYS_THIRD_PARTY.has(code)) return 'wdi-third-party';
  return /^\s*CC\s*BY[\s-]*4\.0\s*$/i.test(licenseType ?? '') ? 'cc-by-4.0' : 'wdi-third-party';
}

// Strictest of several licenses: any third-party part makes the row third-party.
const strictest = (ids) => (ids.every((l) => l === 'cc-by-4.0') ? 'cc-by-4.0' : 'wdi-third-party');

const base = (entityId, key, period, lastUpdated, license, method) => ({
  entity_id: entityId, field_key: key, period: String(period), as_of: lastUpdated,
  source_id: SOURCE, license_id: license, method, retrieved_at: TODAY,
});

// Latest YEARS years per mapped entity, newest first. The World Bank's world total (WLD)
// goes on the World page.
function byEntityYears(apiRows) {
  const m = new Map();
  for (const r of apiRows) {
    if (r.value == null) continue;
    const id = r.countryiso3code === 'WLD' ? 'world' : entityByIso3.get(r.countryiso3code);
    if (!id) continue; // regional aggregates, PSE, economies without a page
    if (!m.has(id)) m.set(id, new Map());
    m.get(id).set(String(r.date), r.value);
  }
  return m;
}

export function rowsFor(ind, apiRows, lastUpdated, license = ind.license ?? 'cc-by-4.0') {
  const out = [];
  for (const [entityId, years] of byEntityYears(apiRows)) {
    if (ind.noWorld && entityId === 'world') continue; // always 0
    const ys = [...years.keys()].sort((a, b) => Number(b) - Number(a)).slice(0, YEARS);
    for (const y of ys) {
      const v = round(years.get(y) * (ind.scale ?? 1), ind.digits);
      if (ind.range && (v < ind.range[0] || v > ind.range[1])) continue;
      if (ind.skip?.[entityId]?.includes(y)) continue;
      if (v === 0 && ind.skipZero) continue; // below the series' precision (tiny islands), not a real zero
      out.push({
        ...base(entityId, ind.key, y, lastUpdated, ind.license === 'wdi-third-party' ? 'wdi-third-party' : license, ind.method),
        value: v, value_num: v, unit: ind.unit,
        note: [ind.note, `Compiled by the World Bank from ${ind.from}. Indicator ${ind.code}.`].filter(Boolean).join(' '),
        release: `World Development Indicators: ${ind.name} (${ind.code}), released ${longDate(lastUpdated)}`,
        url: `https://data.worldbank.org/indicator/${ind.code}`,
      });
    }
  }
  return out;
}

// series: code -> { rows, lastUpdated, license }
export function compositeRows(comp, series) {
  const parts = comp.parts.filter((p) => series[p.code]);
  const anchor = comp.needs ?? comp.num ?? parts[0]?.label;
  const data = Object.fromEntries(parts.map((p) => [p.label, byEntityYears(series[p.code].rows)]));
  const anchorPart = parts.find((p) => p.label === anchor);
  if (!anchorPart) return [];
  const lastUpdated = parts.map((p) => series[p.code].lastUpdated).sort().at(-1);
  const license = strictest(parts.map((p) => series[p.code].license));
  const out = [];
  for (const [entityId, years] of data[anchor]) {
    const ys = [...years.keys()].sort((a, b) => Number(b) - Number(a)).slice(0, YEARS);
    for (const y of ys) {
      const items = [];
      for (const p of parts) {
        const v = data[p.label].get(entityId)?.get(y);
        if (v == null) continue;
        items.push({ label: p.label, text: `${p.fmt(round(v, p.digits))} (${y})` });
      }
      const n = comp.num ? data[comp.num].get(entityId)?.get(y) : null;
      const codes = parts.map((p) => p.code).join(', ');
      out.push({
        ...base(entityId, comp.key, y, lastUpdated, license, comp.method),
        value: { items }, value_num: n == null ? null : round(n, parts.find((p) => p.label === comp.num).digits), unit: comp.unit,
        note: [comp.note, `Compiled by the World Bank from ${comp.from}. ${parts.length > 1 ? 'Indicators' : 'Indicator'} ${codes}.`].filter(Boolean).join(' '),
        release: `World Development Indicators (${codes}), released ${longDate(lastUpdated)}`,
        url: `https://data.worldbank.org/indicator/${anchorPart.code}`,
      });
    }
  }
  return out;
}

// Codes the Factbook never updated after a redenomination (Mozambique 2006, Ghana 2007, Zambia 2013,
// Mauritania and Sao Tome 2018, Sierra Leone 2022, Afghanistan 2002, Turkmenistan 2009; Belarus 2016, listed under two old codes), and local
// short forms it used in place of the ISO code (Kuwait KD, China RMB). Peru dropped "nuevo" from the sol's name in December 2015.
const OLD_CODES = { GHC: 'GHS', ZMK: 'ZMW', MZM: 'MZN', MRO: 'MRU', STD: 'STN', SLL: 'SLE', AFA: 'AFN', TMM: 'TMT' };
export const currentCode = (line) => line?.replace('(BYB/BYR)', '(BYN)').replace(/\(([A-Z]{3})\)/, (m, c) => `(${OLD_CODES[c] ?? c})`).replace(/^emalangeni per/, 'emalangeni (SZL) per').replace(/^nuevo sol \(PEN\)/, 'soles (PEN)')
  .replace('(KD)', '(KWD)').replace('(RMB)', '(CNY)').replace(/^baht per/, 'baht (THB) per') ?? null;
// Currencies replaced part-way through the series, by the year a rate is for. Bulgaria adopted the euro on 1 January 2026. Zimbabwe Gold came in April 2024 and
// the Caribbean guilder on 31 March 2025; Venezuela cut zeros in August 2018 (VEF to VES) and again in October 2021.
const veb = (y) => (y < 2018 ? 'bolivars (VEF)' : 'bolivars (VES, partly before six zeros were cut in October 2021)');
export const currencyInYear = (line, year) => {
  const y = Number(year);
  return line
    .replace('Zimbabwean dollars (ZWD)', y >= 2025 ? 'Zimbabwe Gold (ZWG)' : 'Zimbabwean dollars (ZWL)')
    .replace('Netherlands Antillean guilders (ANG)', y >= 2025 ? 'Caribbean guilders (XCG)' : 'Netherlands Antillean guilders (ANG)')
    .replace('leva (BGN)', y >= 2026 ? 'euros (EUR)' : 'leva (BGN)')
    .replace('bolivars (VEB)', y > 2021 ? 'bolivars (VES)' : veb(y));
};

// The Factbook's currency line per entity ("euros (EUR) per US dollar -").
function factbookCurrency(entityId) {
  const f = path.join(ROOT, 'datasets/cia-factbook/observations', `${entityId}.json`);
  if (!fs.existsSync(f)) return null;
  const r = JSON.parse(fs.readFileSync(f, 'utf8')).find((x) => x.field_key === 'economy.exchange_rates');
  return currentCode(r?.value?.items?.find((i) => /^currency$/i.test(i.label))?.text);
}

export function exchangeRows({ rows, lastUpdated, license }, currencyOf = factbookCurrency) {
  const out = [];
  for (const [entityId, years] of byEntityYears(rows)) {
    const cur = currencyOf(entityId);
    if (!cur) continue;
    const ys = [...years.keys()].sort((a, b) => Number(b) - Number(a)).slice(0, YEARS);
    for (const y of ys) {
      const v = round(years.get(y), EXCHANGE.digits);
      out.push({
        ...base(entityId, EXCHANGE.key, y, lastUpdated, license, EXCHANGE.method),
        value: { items: [{ label: 'Currency', text: currencyInYear(cur, y) }, { label: `Exchange rates ${y}`, text: `${num(v, EXCHANGE.digits)} (${y})` }] },
        value_num: v, unit: 'local currency units per US dollar',
        note: `Annual average official rate. Compiled by the World Bank from ${EXCHANGE.from}. Indicator ${EXCHANGE.code}.`,
        release: `World Development Indicators: ${EXCHANGE.name} (${EXCHANGE.code}), released ${longDate(lastUpdated)}`,
        url: `https://data.worldbank.org/indicator/${EXCHANGE.code}`,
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

// Finds { id: 'License_Type', value } anywhere in the metadata response.
export function findMeta(node, id) {
  if (!node || typeof node !== 'object') return undefined;
  if (Array.isArray(node)) { for (const x of node) { const v = findMeta(x, id); if (v !== undefined) return v; } return undefined; }
  if (node.id === id && 'value' in node) return node.value;
  for (const v of Object.values(node)) { const f = findMeta(v, id); if (f !== undefined) return f; }
  return undefined;
}

async function fetchLicense(code) {
  try {
    const body = await getJson(`https://api.worldbank.org/v2/sources/2/series/${code}/metadata?format=json`);
    return { type: findMeta(body, 'License_Type') ?? null, url: findMeta(body, 'License_URL') ?? null };
  } catch (err) {
    console.warn(`${code}: license metadata unavailable (${err.message}); treating as third-party`);
    return { type: null, url: null };
  }
}

async function main() {
  const byEntity = new Map();
  const add = (rows) => { for (const r of rows) { if (!byEntity.has(r.entity_id)) byEntity.set(r.entity_id, []); byEntity.get(r.entity_id).push(r); } };
  const series = {};
  const licenses = {};
  for (const code of ALL_CODES) {
    const [data, lic] = await Promise.all([fetchIndicator(code), fetchLicense(code)]);
    series[code] = { ...data, license: licenseFromMeta(code, lic.type) };
    licenses[code] = { license_type: lic.type, license_url: lic.url, license_id: series[code].license };
  }
  const report = (code, key, n) => console.log(`${code.padEnd(22)} ${key.padEnd(36)} ${String(n).padStart(5)} rows  ${String(licenses[code]?.license_type ?? '').padEnd(10)} -> ${licenses[code]?.license_id ?? ''}`);
  for (const ind of INDICATORS) {
    const s = series[ind.code];
    const out = rowsFor(ind, s.rows, s.lastUpdated, s.license);
    report(ind.code, ind.key, out.length);
    add(out);
  }
  for (const comp of COMPOSITES) {
    const out = compositeRows(comp, series);
    for (const p of comp.parts) report(p.code, comp.key, out.length);
    add(out);
  }
  const ex = exchangeRows(series[EXCHANGE.code]);
  report(EXCHANGE.code, EXCHANGE.key, ex.length);
  add(ex);

  const flagged = flagDisagreements(byEntity);
  writeReview(SOURCE, flagged);
  const res = writeObservations(SOURCE, byEntity);
  const updates = Object.values(series).map((s) => s.lastUpdated).filter(Boolean).sort();
  const third = Object.entries(licenses).filter(([, l]) => l.license_id !== 'cc-by-4.0').map(([c]) => c);
  writeJson(`datasets/${SOURCE}/licenses.json`, { about: 'License of each WDI series as read from the World Bank metadata API on the last refresh. Rows from series not marked CC BY 4.0 carry wdi-third-party.', checked: TODAY, series: licenses });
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
    note: `Latest WDI update seen: ${updates.at(-1)}. Each series' license is read from the WDI metadata; ${third.length} series compiled by third parties (${third.join(', ')}) carry the wdi-third-party license.`,
    refresh: 'npm run refresh:wb',
  });
  console.log(`wb-wdi: ${res.total} rows for ${res.entities} entities, ${res.changed} new or changed; ${flagged.length} differ from the Factbook by more than 25%`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
