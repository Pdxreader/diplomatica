// Share cards (1200x630 JPEG) for section hubs that have no card of their own yet:
// About, Airports, World clock, UTC, Meeting planner, Crops and food trade, Business-day API, Press and updates, Compare, Holidays, Travel advisories and their alerts, Sanctions, Widgets, the World and Security Monitors and the guides (how to cite, API for AI assistants). Drawn from our own layout and Natural Earth borders (public
// domain), so each card is CC BY 4.0 like the other cards. No figures on the cards:
// they are static images and figures would go stale.
//
//   node scripts/media/build-section-cards.mjs            (all)
//   node scripts/media/build-section-cards.mjs airports   (only this one)
//
// Run from the repo root. Needs Playwright with Chromium. Writes public/media/cards/<name>.jpg.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { esc, page as themePage, signature, source, dots, fit } from './card-theme.mjs';
import { COLOR } from '../../src/lib/brand.js';
import { LIST_DATA } from '../../src/lib/list-guides.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'public/media/cards');
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-map.json'), 'utf8'));

// Dark brand style (scripts/media/card-theme.mjs). `side` is the dot-matrix world map;
// worldSvg(fill) keeps the old call shape: places the fill picks out in dark teal or gold
// become the gold highlight, everything else is a teal dot.
const worldSvg = (fill) => {
  const hi = {};
  for (const id of Object.keys(map.paths)) if (['#0e5a63', '#c9a227'].includes(fill(id))) hi[id] = COLOR.gold;
  return dots({ left: 560, top: 120, width: 620, height: 330, hi });
};
const card = ({ kicker, title, sub, foot, side }) => themePage(`${side}${source(foot)}
<div class="wrap"><p class="kicker">${esc(kicker)}</p><h1 style="font-size:${fit(title, 70)}px">${esc(title)}</h1><p class="sub">${esc(sub)}</p></div>
${signature('diplomatica.io')}`, `.wrap{position:absolute;left:64px;top:92px;width:560px}h1{margin:22px 0 20px}.sub{font-size:23px;max-width:520px}`);

// Data maps for list guides: the gold dots are the countries in the guide's first table.
const AUDIT_PLACES = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/factbook-audit/findings.json'), 'utf8')).findings.map((f) => f.place));
const listIds = (k, n = Infinity) => new Set(LIST_DATA[k]().tables.flatMap((t) => t.rows).slice(0, n).map((r) => r.e.id));
const dataMap = (k, n) => { const ids = listIds(k, n); return worldSvg((id) => (ids.has(id) ? '#c9a227' : '#cfe3e4')); };

const jobs = [
  ['world-monitor', card({ kicker: 'Open data', title: 'World Monitor', sub: 'What changed in the world’s country data: new leaders, travel advisories and new official figures.', foot: 'Every change with its source, license and year', side: worldSvg(() => '#5aa9ae') })],
  ['security-monitor', card({ kicker: 'Security and conflict', title: 'Security Monitor', sub: 'What changed in sanctions, military and conflict data, newest first.', foot: 'Every change with its source, license and year', side: worldSvg(() => '#9fcfd2') })],
  ['food', card({ kicker: 'Crops and food trade', title: 'Crops and Food Trade by Country', sub: 'Who grows, uses, imports and exports wheat, rice, corn, soybeans, coffee, sugar and meat.', foot: 'USDA open data, cited and dated', side: worldSvg(() => '#5aa9ae') })],
  ['airports', card({ kicker: 'Airports', title: 'Airports by Country', sub: 'Every country’s airports with IATA and ICAO codes, and which have scheduled flights.', foot: 'Open data from OurAirports, cited and dated', side: worldSvg(() => '#5aa9ae') })],
  ['sanctions', card({ kicker: 'Security and conflict', title: 'Sanctions by Country', sub: 'Which countries face US, UK and UN sanctions programs, with links to the official lists.', foot: 'From official government and UN sources', side: worldSvg(() => '#9fcfd2') })],
  ['how-to-cite', card({ kicker: 'Guide', title: 'How to Cite Country Data', sub: 'What to include, which year to give, and examples in APA, MLA, Chicago and AP style.', foot: 'Every figure with its source, license and year', side: worldSvg(() => '#9fcfd2') })],
  ['ai-api', card({ kicker: 'For AI assistants', title: 'Country Facts API for AI', sub: 'MCP server, JSON API, Markdown and llms.txt. Free, no key, every fact cited.', foot: 'diplomatica.io/mcp', side: worldSvg(() => '#5aa9ae') })],
  ['guides', card({ kicker: 'Guides', title: 'Guides to Country Data', sub: 'Citing figures, country codes, capitals, continents, GDP and population.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#9fcfd2') })],
  ['cite-factbook', card({ kicker: 'Guide', title: 'How to Cite the CIA World Factbook', sub: 'The final edition, which year and link to use, and APA, MLA and Chicago examples.', foot: 'Public-domain final edition, kept with its years', side: worldSvg(() => '#5aa9ae') })],
  ['fix-cia-links', card({ kicker: 'Free tool', title: 'Fix Dead CIA World Factbook Links', sub: 'Paste an old cia.gov link and get the working page, an archived copy and a citation.', foot: 'Every Factbook link shape, 1990s to 2026', side: worldSvg(() => '#5aa9ae') })],
  ['cia-factbook-errors', card({ kicker: 'Data audit', title: 'Errors in the Final CIA World Factbook', sub: 'Lines that were already wrong when it closed, each checked in an official source.', foot: 'Free list with sources, CC BY 4.0', side: worldSvg((id) => (AUDIT_PLACES.has(id) ? '#c9a227' : '#cfe3e4')) })],
  ['country-codes', card({ kicker: 'Reference', title: 'Country Codes List', sub: 'ISO alpha-2, alpha-3 and numeric codes, UN M49 and CIA codes, with CSV and JSON.', foot: 'Every country and territory', side: worldSvg(() => '#9fcfd2') })],
  ['capital-cities', card({ kicker: 'Reference', title: 'Capital Cities of the World', sub: 'Every capital with its coordinates and time zone, and countries with more than one.', foot: 'From the CIA World Factbook final edition', side: worldSvg(() => '#5aa9ae') })],
  ['countries-by-continent', card({ kicker: 'Reference', title: 'Countries by Continent', sub: 'How many countries are on each continent, with capitals and populations.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#9fcfd2') })],
  ['gdp-explained', card({ kicker: 'Explainer', title: 'GDP Explained', sub: 'Nominal, PPP and per capita: what each measures and which one to cite.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#5aa9ae') })],
  ['press', card({ kicker: 'Press', title: 'Press and Updates', sub: 'What the Diplomatica Factbook shipped each month, and how search engines and AI assistants use it.', foot: 'Every figure with its period and source', side: worldSvg(() => '#5aa9ae') })],
  ['widgets', card({ kicker: 'Free widgets', title: 'Country Data Widgets for Your Site', sub: 'Country fact cards and ranking charts to paste into any page, in nine languages.', foot: 'Every figure with its source, license and year', side: worldSvg(() => '#5aa9ae') })],
  ['population-figures', card({ kicker: 'Explainer', title: 'Why Population Figures Differ', sub: 'World Bank, UN, CIA and national figures for the same year, compared.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#9fcfd2') })],
  ['compare', card({ kicker: 'Compare', title: 'Country vs Country', sub: 'Two countries side by side: population, economy, health and more, every figure with its year and source.', foot: 'Popular comparisons in nine languages', side: worldSvg((id) => (id === 'brazil' ? '#0e5a63' : id === 'india' ? '#c9a227' : '#cfe3e4')) })],
  ['largest-economies-in-the-world', card({ kicker: 'Ranking guide', title: 'Largest Economies in the World', sub: 'The 20 largest economies by GDP, with PPP and per person figures.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#5aa9ae') })],
  ['richest-countries-in-the-world', card({ kicker: 'Ranking guide', title: 'Richest Countries in the World', sub: 'GDP per person at purchasing power parity and at market exchange rates.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#9fcfd2') })],
  ['most-populous-countries', card({ kicker: 'Ranking guide', title: 'Most Populous Countries', sub: 'The 20 countries with the most people, with density and sources.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#5aa9ae') })],
  ['largest-countries-by-area', card({ kicker: 'Ranking guide', title: 'Largest Countries by Area', sub: 'The 20 largest countries in square kilometres and square miles.', foot: 'From the CIA World Factbook final edition', side: worldSvg(() => '#9fcfd2') })],
  ['smallest-countries-in-the-world', card({ kicker: 'Ranking guide', title: 'Smallest Countries in the World', sub: 'The 20 smallest countries, and the smallest on each continent.', foot: 'From the CIA World Factbook final edition', side: worldSvg(() => '#5aa9ae') })],
  ['landlocked-countries', card({ kicker: 'Reference', title: 'Landlocked Countries', sub: 'Every country with no coastline, by continent, and the two doubly landlocked.', foot: 'From the CIA World Factbook final edition', side: worldSvg(() => '#9fcfd2') })],
  ['countries-with-the-most-time-zones', card({ kicker: 'Reference', title: 'Countries with the Most Time Zones', sub: 'Every country that spans more than one time zone, with its UTC offsets.', foot: 'From the IANA tz database', side: worldSvg(() => '#5aa9ae') })],
  ['life-expectancy-by-country', card({ kicker: 'Ranking guide', title: 'Life Expectancy by Country', sub: 'The countries with the highest and the lowest life expectancy at birth.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#9fcfd2') })],
  ['easter-holidays-by-country', card({ kicker: 'Public holidays', title: 'Easter Holidays by Country', sub: 'Good Friday, Easter Monday and Holy Thursday days off, Western and Orthodox. Gold: countries with an Easter holiday.', foot: 'Dates from python-holidays, cited and dated', side: dataMap('easter') })],
  ['countries-with-the-most-public-holidays', card({ kicker: 'Ranking guide', title: 'Countries with the Most Public Holidays', sub: 'National public holidays in the year. Gold: the 20 countries with the most.', foot: 'Dates from python-holidays, cited and dated', side: dataMap('mostholidays', 20) })],
  ['countries-with-the-longest-coastline', card({ kicker: 'Ranking guide', title: 'Countries with the Longest Coastline', sub: 'Coastline in kilometres and miles. Gold: the 20 longest coastlines.', foot: 'From the CIA World Factbook final edition', side: dataMap('coastline', 20) })],
  ['extreme-poverty-by-country', card({ kicker: 'Ranking guide', title: 'Extreme Poverty by Country', sub: 'Share of people living on less than $3.00 a day. Gold: the 20 highest rates.', foot: 'World Bank (CC BY 4.0), with survey years', side: dataMap('poverty', 20) })],
  ['daylight-saving-time-by-country', card({ kicker: 'Time zones', title: 'Daylight Saving Time by Country', sub: 'Which countries change their clocks for summer time, and when. Gold: countries where clocks change.', foot: 'From the IANA tz database, cited and dated', side: dataMap('dst', LIST_DATA.dst().tables[0].rows.length) })],
  ['world-clock', card({ kicker: 'World clock', title: 'Current Time in Every Country', sub: 'Live clocks, UTC offsets and daylight saving time for every country, and a meeting planner.', foot: 'From the IANA tz database, cited and dated', side: dots({ left: 560, top: 120, width: 620, height: 330, pins: ['united-states', 'brazil', 'united-kingdom', 'nigeria', 'india', 'china', 'japan', 'australia'] }) })],
  ['utc-time', card({ kicker: 'World clock', title: 'UTC Time Now', sub: 'Coordinated Universal Time, live, with ISO 8601, Unix time and every country by UTC offset.', foot: 'From the IANA tz database, cited and dated', side: worldSvg((id) => (['united-kingdom', 'portugal', 'iceland', 'ghana', 'senegal', 'cote-divoire', 'mali', 'morocco'].includes(id) ? '#c9a227' : '#cfe3e4')) })],
  ['meeting-planner', card({ kicker: 'Meeting planner', title: 'Find a Meeting Time Across Time Zones', sub: 'Compare up to eight places hour by hour, with working hours, weekends and public holidays.', foot: 'Free, in nine languages', side: dots({ left: 560, top: 120, width: 620, height: 330, pins: ['united-states', 'united-kingdom', 'japan'] }) })],
  ['about', card({ kicker: 'About', title: 'About the Diplomatica Factbook', sub: 'Who runs it, where the data comes from, and how every figure stays cited.', foot: 'Independent, free, open data for people and AI', side: worldSvg(() => '#9fcfd2') })],
  ['business-day-api', card({ kicker: 'Business-day API', title: 'Working Days and Holidays API', sub: 'Is it a working day? Add working days, count them, with China’s make-up workdays and official notices.', foot: 'Free JSON API and MCP tools, every date cited', side: worldSvg((id) => (id === 'china' ? '#0e5a63' : '#cfe3e4')) })],
  ['travel-advisories', card({ kicker: 'Travel advisories', title: 'Travel Advisories Compared', sub: 'What eight governments advise, on one scale, with history.', foot: 'Official government advice, cited and dated', side: worldSvg(() => '#9fcfd2') })],
  ['travel-advisory-alerts', card({ kicker: 'Travel advisories', title: 'Travel Advisory Alerts', sub: 'Free feeds when any of eight governments changes its travel advice, for one country or all.', foot: 'Official government advice, checked daily', side: worldSvg(() => '#5aa9ae') })],
  ['holidays', card({ kicker: 'Public holidays', title: 'Public Holidays by Country', sub: 'Every national holiday with its weekday, long weekends and a calendar for each year.', foot: 'Dates from python-holidays, cited and dated', side: worldSvg(() => '#5aa9ae') })],
  ['freshness', card({ kicker: 'Open data', title: 'Data Freshness and Coverage', sub: 'When each source was last checked, what it covers, and what changed on country pages.', foot: 'Every figure with its source, license and year', side: worldSvg(() => '#5aa9ae') })],
  ['pricing', card({ kicker: 'API pricing · Coming soon', title: 'Free, Builder and Business Plans', sub: 'The core Factbook API stays free with no key. Paid plans with business-day math, more advisories and archives are coming soon.', foot: 'Upstream credit kept on every plan', side: worldSvg(() => '#9fcfd2') })],
  ['og', card({ kicker: 'The open world factbook', title: 'Every Country, in Plain Facts You Can Cite', sub: 'Cited facts on every country. Open data for people and AI.', foot: 'Natural Earth (public domain) · CC BY 4.0', side: dots({ left: 560, top: 120, width: 620, height: 330, pins: ['united-states', 'brazil', 'nigeria', 'egypt', 'india', 'japan', 'australia', 'germany'] }) })],
];
const only = new Set(process.argv.slice(2));
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const tmp = path.join(OUT, '.section-card.html');
for (const [name, html] of jobs) {
  if (only.size && !only.has(name)) continue;
  fs.writeFileSync(tmp, html);
  await tab.goto('file://' + tmp);
  await tab.evaluate(() => document.fonts.ready);
  await tab.waitForTimeout(40);
  await tab.screenshot(name === 'og' ? { path: path.join(ROOT, 'public/og.png'), type: 'png' } : { path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 });
}
fs.rmSync(tmp, { force: true });
await browser.close();
console.log('section cards written to public/media/cards/');
