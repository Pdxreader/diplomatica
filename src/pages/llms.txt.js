import { SITE, getEntities, publicFields, getFields } from '../lib/data.js';
import { LOCALES } from '../i18n/locales.js';
import { FOUNDER, COMPANY } from '../lib/seo.js';
import { siteUpdated } from '../lib/changes.js';
import { PLANS as BULK_PLANS } from '../lib/bulk-license.js';
import { bulkStrings } from '../i18n/bulk-license.js';

const kinds = { sovereign: 'Countries', dependency: 'Dependencies and territories', disputed: 'Disputed territories', other: 'Other', world: 'World', ocean: 'Oceans' };

export function GET() {
  const B = bulkStrings('en');
  const per = { once: B.oneTime, month: B.perMonth, year: B.perYear };
  const usd = (v) => `$${v.toLocaleString('en-US')}`;
  const bulkPrices = BULK_PLANS.map((p) => `${B.plans[p.id][0]} ${p.from == null ? 'by quote' : `${p.from === p.to ? usd(p.from) : `${usd(p.from)} to ${usd(p.to)}`} ${per[p.per]}`}`).join(', ');
  const rankable = getFields().filter((f) => f.rankable).map((f) => `- ${f.label}: ${SITE}/rank/${f.key}/ (JSON: ${SITE}/v1/fields/${f.key}/ranking.json)`).join('\n');
  const body = `# Diplomatica Factbook

> The successor to the CIA World Factbook. Clear, cited facts about ${getEntities().length} countries, territories and oceans. The base layer is the final edition of the CIA World Factbook (public domain; the CIA discontinued it in February 2026). Every fact carries its source, license, period and a citation string.

Diplomatica is independent and not affiliated with the CIA. ${COMPANY ? `It is run by ${COMPANY}, founded by ${FOUNDER.name}` : `It is run by its founder, ${FOUNDER.name}`} (${SITE}/about/#who-runs-diplomatica); contact: ${SITE}/contact/.

Data last updated: ${siteUpdated().date} (${siteUpdated().changes30} values changed in the last 30 days). Update log: ${SITE}/freshness/#log; change feed: ${SITE}/world-monitor/feed.xml.

## How to cite
Each fact has a permanent URL of the form ${SITE}/country/{id}/#{field_key}, for example ${SITE}/country/france/#people.population. Military, armed conflict, sanctions, terrorism, risk and transnational-issue facts are on a separate page per country, ${SITE}/country/{id}/security/#{field_key} (for example ${SITE}/country/ukraine/security/#conflict.deaths_total), with an overview at ${SITE}/security/. The JSON for each fact includes a "cite" string. Please quote the period (the year a figure describes), since most values are estimates.

## Guides
- How to cite a country figure (the five parts of a citation, which year to give, APA, MLA, Chicago and AP-style examples built from live facts): ${SITE}/how-to-cite-country-data/
- Country facts API for AI assistants (choosing between the MCP server, JSON API, Markdown pages and llms.txt; a function-calling tool definition; instructions that make an assistant cite): ${SITE}/country-facts-api-for-ai/
- How to cite the CIA World Factbook after it ended (final edition, which year and link to use, APA, MLA and Chicago examples): ${SITE}/how-to-cite-cia-world-factbook/
- Fix dead CIA World Factbook links (paste any old cia.gov or odci.gov Factbook URL, 1990s to 2026, to get the matching page for the same country, field or ranking, an Internet Archive copy and a citation; or replace www.cia.gov with diplomatica.io in the link; or enter a page address, such as a library guide, to list every dead Factbook link on it): ${SITE}/fix-cia-world-factbook-links/ (API: ${SITE}/v1/cia-link?url=... for links, ${SITE}/v1/cia-link/page?url=... for a whole page; MCP tools resolve_cia_factbook_link and check_page_for_cia_links)
- Errors in the final CIA World Factbook (audit of lines already wrong when it closed on 4 February 2026: citizenship rules, election dates and more, each with the Factbook text, the correct value and an official source): ${SITE}/cia-world-factbook-errors/ (CSV: ${SITE}/cia-world-factbook-errors.csv; JSON: ${SITE}/v1/factbook-audit.json; Markdown: ${SITE}/cia-world-factbook-errors.md)
- Country codes list (ISO 3166-1 alpha-2, alpha-3, numeric, UN M49 and CIA GEC codes): ${SITE}/country-codes/ (CSV: ${SITE}/country-codes.csv; JSON: ${SITE}/v1/country-codes.json)
- Capital cities of the world (every capital with coordinates and time zone; countries with more than one capital): ${SITE}/capital-cities/
- Countries by continent (how many countries on each continent, with capitals and populations): ${SITE}/countries-by-continent/
- GDP explained (nominal, PPP and per capita, with live figures and ranks): ${SITE}/gdp-explained/
- Why population figures differ between sources (World Bank, UN, CIA Factbook and national offices compared for the ten most populous countries): ${SITE}/why-population-figures-differ/
- Largest economies in the world (top 20 by nominal GDP, with GDP at PPP and per person): ${SITE}/largest-economies-in-the-world/
- Richest countries in the world (top 20 by GDP per person at PPP, with market-rate figures): ${SITE}/richest-countries-in-the-world/
- Most populous countries (top 20 by population, with density, source and year): ${SITE}/most-populous-countries/
- Largest countries by area (top 20, sq km and sq mi; United States vs China area explained): ${SITE}/largest-countries-by-area/
- Smallest countries in the world (20 smallest by area; smallest on each continent): ${SITE}/smallest-countries-in-the-world/
- Landlocked countries (every country with no coastline, by continent; doubly landlocked countries): ${SITE}/landlocked-countries/
- Countries with the most time zones (every country with more than one, UTC offset ranges, IANA tz database): ${SITE}/countries-with-the-most-time-zones/
- Life expectancy by country (20 highest and 20 lowest, with source and year): ${SITE}/life-expectancy-by-country/
- Easter holidays by country (next Easter's dates, Western and Orthodox; every country with Holy Thursday, Good Friday or Easter Monday off): ${SITE}/easter-holidays-by-country/
- Countries with the most public holidays (20 most and 20 fewest national public holidays in the year, python-holidays): ${SITE}/countries-with-the-most-public-holidays/
- Countries with the longest coastline (top 20 in km and miles, CIA World Factbook; the coastline paradox): ${SITE}/countries-with-the-longest-coastline/
- Extreme poverty by country (share living on less than $3.00 a day at 2021 PPP, World Bank, with survey years): ${SITE}/extreme-poverty-by-country/
- Daylight saving time by country (which countries change their clocks, next dates forward and back, IANA tz database; most populous countries without summer time): ${SITE}/daylight-saving-time-by-country/
- All guides: ${SITE}/guides/
- Free embeddable widgets for other websites (a country fact card for any country and top-10 ranking charts, as iframe code with a credit link; every figure shows its period, source and license; 9 languages): ${SITE}/widgets/ (card data: ${SITE}/embed/data/cards-en.json)
- Bulk data license (planned, not on sale yet; launch prices: ${bulkPrices}): the resale-safe facts as ten ready-to-use tables (country code lookup with ISO/UN/CIA/World Bank codes, field catalog, every fact with topic tags and quality flags, latest values with ranks and per-person figures, country-by-year panel, regional averages, business-day calendars, change file) in CSV, Parquet and JSON Lines with a Frictionless datapackage.json, numbered releases, checksums, written commercial rights, Factbook history 1990-2025 (in preparation) and a refresh schedule; the free API, MCP server and open snapshot stay free: ${SITE}/bulk-data-license/ (Markdown: ${SITE}/bulk-data-license.md; free sample: ${SITE}/bulk-data-license-sample.csv; free schema: ${SITE}/bulk-data-license-datapackage.json)
- Brand guide and press kit (logo files in SVG and PNG, colors, fonts, social image sizes, short and long descriptions for press; 9 languages): ${SITE}/brand/ (zip: ${SITE}/brand/diplomatica-brand-kit.zip)
- Press and monthly updates (what shipped each month, pages and languages, Google indexing, AI crawler and assistant use, each figure with its period and source; press contact; 9 languages): ${SITE}/press/ (Markdown: ${SITE}/press.md)
All guides are also published in every translated language, e.g. ${SITE}/es/how-to-cite-country-data/.
- Site search (countries, key figures, rankings, currencies, airports, holidays and guides; built in the browser, so the page itself is not indexed): ${SITE}/search/?q=japan+population. The index it reads is ${SITE}/search/en.json (one file per language: /search/es.json ...).

## MCP server (for AI assistants and agents)
- Endpoint (Streamable HTTP, no key): ${SITE}/mcp
- Tools: search_countries, get_country, get_facts, rank_countries, list_fields, recent_changes. Every fact returned has source, license, period and a cite string.
- Setup guide: ${SITE}/mcp-server/

## API (no key needed)
- OpenAPI description: ${SITE}/v1/openapi.json
- Index: ${SITE}/v1/index.json
- All entities with ids and ISO codes: ${SITE}/v1/entities.json
- One entity, all current facts grouped by category: ${SITE}/v1/entities/{id}.json (example: ${SITE}/v1/entities/japan.json)
- Field catalog (${publicFields().length} fields): ${SITE}/v1/fields.json
- One field for every entity: ${SITE}/v1/fields/{key}.json
- Ranking of sovereign states: ${SITE}/v1/fields/{key}/ranking.json (its "periods" object says whether rows describe different years)
- Limits: no key and no per-user rate limit; static JSON cached up to an hour; the MCP server shares a free-plan quota of 100,000 requests a day for the whole site; no uptime guarantee. Details and bulk downloads: ${SITE}/data/#limits, ${SITE}/data/#downloads
- Sources and licenses: ${SITE}/v1/sources.json, ${SITE}/v1/licenses.json
- Freshness of every source (coverage, newest period, last check): ${SITE}/v1/freshness.json
- Latest changes to values on country pages (previous and current value, each with period, source and license): ${SITE}/v1/changes.json; one country's full change log is under "changes" in ${SITE}/v1/entities/{id}.json
- World Monitor events (leader changes, travel advisories, sanctions, new sources, data refreshes; each with the changes behind it): ${SITE}/v1/monitor.json

## World Finance (currencies and crypto)
- Currencies, the places that use them and central bank rates (ECB, National Bank of Poland): ${SITE}/currencies/ (JSON: ${SITE}/v1/currencies.json; one currency with a year of history: ${SITE}/v1/currencies/{code}.json, e.g. ${SITE}/v1/currencies/jpy.json)
- Each currency as Markdown (rate, change, places, yearly averages, sources): ${SITE}/currencies/{code}.md (e.g. ${SITE}/currencies/jpy.md)
- Currency pair pages: ${SITE}/currencies/convert/{a}-to-{b}/ (e.g. ${SITE}/currencies/convert/usd-to-eur/)
- Cryptocurrency guides: ${SITE}/crypto/ and ${SITE}/crypto/{id}/ (e.g. ${SITE}/crypto/bitcoin/). Guides are CC BY 4.0 (JSON: ${SITE}/v1/crypto.json). Prices on those pages are powered by CoinGecko and are not part of the API.
- Not financial advice. Rates are central bank reference (mid-market) rates.

## Other languages
Country pages, rankings, World Finance (currencies and crypto guides), Airports, Crops and food trade and the home page are also published in ${LOCALES.map((l) => l.english).join(', ')}, each in its own folder (for example ${SITE}/ja/country/japan/ and ${SITE}/ja/currencies/jpy/). Each has its own guide:
${LOCALES.map((l) => `- ${l.english} (${l.name}): ${SITE}/${l.code}/ and ${SITE}/${l.code}/llms.txt`).join('\n')}
Country names in every language are in ${SITE}/v1/entities.json ("names"), and the MCP server's search_countries accepts them.

## Rankings
Each ranking page opens with which country is highest and lowest, then lists every sovereign country with its value, year and a link to the fact.
${rankable}

## Pages
- Countries: ${SITE}/countries/
- Fields: ${SITE}/fields/ (one page per field with every country's value: ${SITE}/field/{key}/, e.g. ${SITE}/field/people.population/)
- World Finance hub (currencies, exchange rates, crypto guides): ${SITE}/finance/
- Alliances and international groups (EU, NATO, G20 and more, with member countries): ${SITE}/groups/ and ${SITE}/groups/{slug}/
- Airports by country (OurAirports, public domain): ${SITE}/airports/ and one page per country with IATA and ICAO codes, ${SITE}/airports/{id}/ (e.g. ${SITE}/airports/japan/; Markdown: ${SITE}/airports/japan.md; JSON: ${SITE}/v1/airports.json and ${SITE}/v1/airports/{id}.json)
- Crops and food trade by country (USDA Foreign Agricultural Service PSD database, CC BY 4.0): production, domestic use, imports and exports of wheat, corn, rice, barley, sorghum, soybeans, rapeseed, palm oil, sugar, coffee, cotton, beef, pork and chicken, in tonnes with world shares: ${SITE}/food/ and one ranking page per crop, ${SITE}/food/{crop}/ (e.g. ${SITE}/food/wheat/; Markdown: ${SITE}/food/wheat.md; JSON: ${SITE}/v1/food.json, ${SITE}/v1/food/{crop}.json, ${SITE}/v1/food/countries.json). Each country page has a "Crops and food trade" section (#food). The European Union is reported as one place for most crops.
- Public holidays by country and year (with .ics calendars, including make-up working days, and holidays by state or province for 38 countries): ${SITE}/holidays/ and ${SITE}/holidays/{id}/{year}/
- World clock (current local time in every country and territory, with IANA time zones, standard and summer UTC offsets, next daylight saving changes, weekend days and the next public holidays; live clocks run in the browser): ${SITE}/time/ and ${SITE}/time/{id}/ (e.g. ${SITE}/time/japan/), city pages for big cities in countries with several zones (e.g. ${SITE}/time/new-york/), UTC now with ISO 8601 and Unix time: ${SITE}/time/utc/, and a meeting planner that compares up to eight places hour by hour with working hours, weekends and holidays: ${SITE}/time/meeting-planner/?p=utc,new-york,japan&d=2027-01-20. JSON: ${SITE}/v1/time.json
- Business-day API (is a date a working day, next working day, add or count working days; national calendars, plus 650+ state, province and regional calendars in 38 countries (ask /v1/workdays/US-CA/check or add region=), with observed and swapped days off and China's make-up workdays (调休); each year predicted or confirmed by an official notice; free, no key): ${SITE}/business-day-api/ (Markdown: ${SITE}/business-day-api.md; calendars: ${SITE}/v1/calendars/{id}.json, ${SITE}/v1/calendars/{id}/subdivisions.json and ${SITE}/v1/calendars/status.json; date math: ${SITE}/v1/workdays/{id}/check?date=2027-01-31, /next, /previous, /add?date=&days=, /between?start=&end=, POST ${SITE}/v1/workdays/batch)
- Travel advisories compared (US, UK, Canada, Japan, the Netherlands, New Zealand, France and Taiwan on one 1-4 scale, with the median level, links to the full advice and history since 8 December 2026): ${SITE}/travel-advisories/ (Markdown: ${SITE}/travel-advisories.md; JSON: ${SITE}/v1/advisories.json, ${SITE}/v1/advisories/{id}.json, ${SITE}/v1/advisories/changes.json; history API: ${SITE}/v1/advisories/history/{id}?issuer=us&since=2026-12-08)
- API pricing, coming soon (planned Builder $29/month and Business $99/month plans with business-day math, more advisories, archives and commercial rights; nothing is sold or gated yet, so every API and MCP tool is free with no key; the core Factbook API stays free after launch, and upstream credit is kept on every plan): ${SITE}/pricing/
- Travel advisory alerts (every change to that advice, newest first; free feeds for the world and for each country): ${SITE}/travel-advisories/alerts/ (RSS: ${SITE}/travel-advisories/alerts/feed.xml; JSON Feed: ${SITE}/travel-advisories/alerts/feed.json; one country: ${SITE}/v1/advisories/alerts/{id}.xml, add ?levels=1 for level changes only; JSON: ${SITE}/v1/advisories/alerts.json; also in every translated language, e.g. ${SITE}/es/travel-advisories/alerts/)
- Which countries have mandatory military service: ${SITE}/military-service/
- Armed conflicts in the world: ${SITE}/conflicts/
- Sanctions by country (US OFAC, UK and UN Security Council programs named for each country, with official links; counts of SDN and UK list entries by address country; no names): ${SITE}/sanctions/ and ${SITE}/sanctions/{id}/ (e.g. ${SITE}/sanctions/iran/; JSON: ${SITE}/v1/sanctions.json)
- Country risk snapshot (conflict, stability, rule of law, travel advisories): ${SITE}/risk/ (JSON: ${SITE}/v1/risk.json)
- Data and API documentation: ${SITE}/data/
- Country vs country comparisons (curated popular pairs, every figure with its year and source, quick answers on population, area, GDP and life expectancy, and GDP by year and source): ${SITE}/compare/ and ${SITE}/compare/{a}-vs-{b}/ (e.g. ${SITE}/compare/japan-vs-south-korea/; Markdown: ${SITE}/compare/japan-vs-south-korea.md; JSON: ${SITE}/v1/compare.json and ${SITE}/v1/compare/{a}-vs-{b}.json). Any other pair: ${SITE}/compare/?a={id}&b={id}
- Sources: ${SITE}/sources/
- Data freshness and coverage (how recent the facts are, when each source was last checked, latest changes): ${SITE}/freshness/ (also in every translated language, e.g. ${SITE}/es/freshness/)
- World Monitor (what changed in the world's country data: new leaders, travel advisories, new sources, data refreshes; newest first): ${SITE}/world-monitor/ (RSS: ${SITE}/world-monitor/feed.xml; JSON Feed: ${SITE}/world-monitor/feed.json; also in every translated language, e.g. ${SITE}/es/world-monitor/). Sanctions, military and conflict changes: ${SITE}/security/monitor/ (RSS: ${SITE}/security/monitor/feed.xml)
- Methodology (how values are chosen, checked and updated): ${SITE}/methodology/
- Names, borders and disputed places (Taiwan, Kosovo, West Bank, Gaza Strip, Western Sahara, Burma/Myanmar; listing is not a position on status): ${SITE}/methodology/#names
- Values from the CIA World Factbook's final edition carry "method": "factbook_final"; most are 2023 to 2025 estimates that will not be updated, and newer official figures replace them when published.
- Terms of use, including how to reuse and cite our data: ${SITE}/terms/
- Corrections: ${SITE}/corrections/
- About Diplomatica (who runs it): ${SITE}/about/; contact: ${SITE}/contact/
- Privacy: ${SITE}/privacy/; accessibility: ${SITE}/accessibility/; image credits and licenses: ${SITE}/image-credits/
- Free lesson plans for teachers (elementary, middle, high school; CC BY 4.0, with printable PDFs): ${SITE}/teach/
- What happened to the CIA World Factbook, and where each section lives now: ${SITE}/cia-world-factbook/
- CIA World Factbook alternatives compared (coverage, updates, citations): ${SITE}/cia-world-factbook-alternatives/

## Every place as Markdown
Each page below is a plain-text copy of the country page: common questions as headings (population, capital, leader, GDP, languages, borders and more) with a one- or two-sentence answer and a numbered source, the country's position in every ranking, then every field with its period, source and citation URL. Each answer is quoted from a cited figure, not written freehand, and names its source. The HTML page is at the same path without ".md" (for example ${SITE}/country/france/).

${Object.entries(kinds).map(([k, title]) => {
  const list = getEntities().filter((e) => e.kind === k);
  return list.length ? `### ${title}\n${list.map((e) => `- [${e.name}](${SITE}/country/${e.id}.md)`).join('\n')}` : '';
}).filter(Boolean).join('\n\n')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
