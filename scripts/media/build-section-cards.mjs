// Share cards (1200x630 JPEG) for section hubs that have no card of their own yet:
// About, Airports, Business-day API, Compare, Holidays, Travel advisories, Sanctions, Widgets, the World and Security Monitors and the guides (how to cite, API for AI assistants). Drawn from our own layout and Natural Earth borders (public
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

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'public/media/cards');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-map.json'), 'utf8'));

const CSS = `*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#f8f6f1;font-family:"DejaVu Sans",Arial,sans-serif;color:#1a1d21;position:relative;overflow:hidden}
.top{position:absolute;left:0;top:0;right:0;height:10px;background:#0e5a63}
.wrap{position:absolute;inset:10px 0 0 0;padding:56px 64px;display:flex;flex-direction:column;justify-content:space-between}
.kicker{font-size:22px;letter-spacing:.08em;text-transform:uppercase;color:#0e5a63;font-weight:700}
h1{font-family:"DejaVu Serif",Georgia,serif;line-height:1.08;margin:18px 0 14px;font-size:64px;max-width:640px}
.sub{font-size:25px;color:#4a4f57;line-height:1.35;max-width:560px}
.brand{font-size:21px;color:#0e5a63;font-weight:700}.brand span{color:#6f747c;font-weight:400}
.map{position:absolute;right:10px;bottom:24px;width:660px}
.map path{stroke:#f8f6f1;stroke-width:.6}`;
const worldSvg = (fill) => `<svg class="map" viewBox="0 0 ${map.width} ${map.height}">${Object.entries(map.paths).map(([id, d]) => `<path d="${d}" fill="${fill(id)}"/>`).join('')}</svg>`;
const card = ({ kicker, title, sub, foot, side }) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="top"></div>${side}
<div class="wrap"><div><p class="kicker">${esc(kicker)}</p><h1>${esc(title)}</h1><p class="sub">${esc(sub)}</p></div><p class="brand">Diplomatica Factbook<br><span>${esc(foot)}</span></p></div></body></html>`;

const jobs = [
  ['world-monitor', card({ kicker: 'Open data', title: 'World Monitor', sub: 'What changed in the world’s country data: new leaders, travel advisories and new official figures.', foot: 'Every change with its source, license and year', side: worldSvg(() => '#5aa9ae') })],
  ['security-monitor', card({ kicker: 'Security and conflict', title: 'Security Monitor', sub: 'What changed in sanctions, military and conflict data, newest first.', foot: 'Every change with its source, license and year', side: worldSvg(() => '#9fcfd2') })],
  ['airports', card({ kicker: 'Airports', title: 'Airports by Country', sub: 'Every country’s airports with IATA and ICAO codes, and which have scheduled flights.', foot: 'Open data from OurAirports, cited and dated', side: worldSvg(() => '#5aa9ae') })],
  ['sanctions', card({ kicker: 'Security and conflict', title: 'Sanctions by Country', sub: 'Which countries face US, UK and UN sanctions programs, with links to the official lists.', foot: 'From official government and UN sources', side: worldSvg(() => '#9fcfd2') })],
  ['how-to-cite', card({ kicker: 'Guide', title: 'How to Cite Country Data', sub: 'What to include, which year to give, and examples in APA, MLA, Chicago and AP style.', foot: 'Every figure with its source, license and year', side: worldSvg(() => '#9fcfd2') })],
  ['ai-api', card({ kicker: 'For AI assistants', title: 'Country Facts API for AI', sub: 'MCP server, JSON API, Markdown and llms.txt. Free, no key, every fact cited.', foot: 'diplomatica.io/mcp', side: worldSvg(() => '#5aa9ae') })],
  ['guides', card({ kicker: 'Guides', title: 'Guides to Country Data', sub: 'Citing figures, country codes, capitals, continents, GDP and population.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#9fcfd2') })],
  ['cite-factbook', card({ kicker: 'Guide', title: 'How to Cite the CIA World Factbook', sub: 'The final edition, which year and link to use, and APA, MLA and Chicago examples.', foot: 'Public-domain final edition, kept with its years', side: worldSvg(() => '#5aa9ae') })],
  ['country-codes', card({ kicker: 'Reference', title: 'Country Codes List', sub: 'ISO alpha-2, alpha-3 and numeric codes, UN M49 and CIA codes, with CSV and JSON.', foot: 'Every country and territory', side: worldSvg(() => '#9fcfd2') })],
  ['capital-cities', card({ kicker: 'Reference', title: 'Capital Cities of the World', sub: 'Every capital with its coordinates and time zone, and countries with more than one.', foot: 'From the CIA World Factbook final edition', side: worldSvg(() => '#5aa9ae') })],
  ['countries-by-continent', card({ kicker: 'Reference', title: 'Countries by Continent', sub: 'How many countries are on each continent, with capitals and populations.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#9fcfd2') })],
  ['gdp-explained', card({ kicker: 'Explainer', title: 'GDP Explained', sub: 'Nominal, PPP and per capita: what each measures and which one to cite.', foot: 'Live figures with their sources and years', side: worldSvg(() => '#5aa9ae') })],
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
  ['about', card({ kicker: 'About', title: 'About the Diplomatica Factbook', sub: 'Who runs it, where the data comes from, and how every figure stays cited.', foot: 'Independent, free, open data for people and AI', side: worldSvg(() => '#9fcfd2') })],
  ['business-day-api', card({ kicker: 'Business-day API', title: 'Working Days and Holidays API', sub: 'Is it a working day? Add working days, count them, with China’s make-up workdays and official notices.', foot: 'Free JSON API and MCP tools, every date cited', side: worldSvg((id) => (id === 'china' ? '#0e5a63' : '#cfe3e4')) })],
  ['travel-advisories', card({ kicker: 'Travel advisories', title: 'Travel Advisories Compared', sub: 'What the US, UK, Canada, Japan and the Netherlands advise, on one scale, with history.', foot: 'Official government advice, cited and dated', side: worldSvg(() => '#9fcfd2') })],
  ['holidays', card({ kicker: 'Public holidays', title: 'Public Holidays by Country', sub: 'Every national holiday with its weekday, long weekends and a calendar for each year.', foot: 'Dates from python-holidays, cited and dated', side: worldSvg(() => '#5aa9ae') })],
  ['freshness', card({ kicker: 'Open data', title: 'Data Freshness and Coverage', sub: 'When each source was last checked, what it covers, and what changed on country pages.', foot: 'Every figure with its source, license and year', side: worldSvg(() => '#5aa9ae') })],
];
const only = new Set(process.argv.slice(2));
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const tmp = path.join(OUT, '.section-card.html');
for (const [name, html] of jobs) {
  if (only.size && !only.has(name)) continue;
  fs.writeFileSync(tmp, html);
  await tab.goto('file://' + tmp);
  await tab.waitForTimeout(60);
  await tab.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 80 });
}
fs.rmSync(tmp, { force: true });
await browser.close();
console.log('section cards written to public/media/cards/');
