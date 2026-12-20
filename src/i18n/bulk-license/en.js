// English text for the planned bulk data license (/bulk-data-license/). Every language
// file has the same keys (tests/bulk-license.test.mjs checks). `x` holds the live counts
// from src/lib/bulk-license.js, already formatted for the language. HTML strings are
// written here, never taken from data.
export const EN = {
  link: 'Bulk data license',
  llms: 'Bulk data license (planned paid plan: resale-safe files with commercial rights, history and a refresh schedule; not on sale yet)',
  title: 'Bulk Data License for Country Facts',
  h1: 'Bulk Data License',
  desc: (x) => `Planned yearly license for the resale-safe Diplomatica country data: ${x.rows} facts on ${x.places} places as files, with commercial rights, history and a set refresh schedule.`,
  crumb: 'Bulk data license',
  lede: 'Every fact on Diplomatica is free to read, query and cite. The bulk data license is a planned yearly plan for teams that need the whole dataset as files, with written commercial rights, history and a promised refresh schedule.',
  status: '<strong>Planned, not on sale yet.</strong> Prices below are placeholder ranges, not quotes, and the license terms are still being written. To join the early list or tell us what you need, email <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a>.',
  imageAlt: 'Bar chart of the facts in the planned Diplomatica bulk data pack by source, led by the CIA World Factbook final edition, UCDP conflict data, World Bank indicators and USDA crop data, with a grey bar for rows left out because their license does not allow resale.',
  imageCaption: 'Resale-safe country data by source',
  imageCredit: 'Counted from each fact’s license when the site is built. Chart: Diplomatica, CC BY 4.0. Data: each source under its own license, listed below.',
  heroKicker: "Country Data Pack · planned",
  ctaJoin: "Join the early list",
  heroAlt: "Product box for the Diplomatica Country Data Pack with a dot-matrix world map, a gold commercial license band and the files it ships as: observations in CSV, Parquet and JSON Lines, a change file, business-day calendars and a license file.",
  heroCredit: "Package art: Diplomatica, CC BY 4.0. World map from Natural Earth (public domain).",
  rowsH: "What a row looks like",
  rowsP: "One fact per row, with stable field keys and the period, source and license of every value. These are real rows from the pack for Japan.",
  rowsAlt: "Table of real rows from the planned Diplomatica Country Data Pack for Japan, one fact per row, each with its field key, value, unit, period, source and license.",
  rowsCaption: "Sample rows from the Country Data Pack: Japan",
  rowsCredit: "Drawn from the pack when the site is built. Chart: Diplomatica, CC BY 4.0. Data: each source under its own license.",
  onPage: 'On this page',

  statsH: 'The resale-safe pack today',
  stats: { rows: 'facts', places: 'countries, territories and oceans', fields: 'fields', sources: 'sources', years: 'years covered' },
  statsNote: 'Counted from the data on this site when it was built. Each fact keeps its period, source, license and link.',

  whyH: 'What you pay for',
  whyP: 'The facts themselves are free here and in the open snapshot. The license is for the work around them that is hard to build yourself:',
  why: [
    ['Commercial clarity', 'A pack built only from sources whose licenses allow resale, a license and source on every row, and written terms your lawyers can sign off on.'],
    ['History', 'All 36 editions of the CIA World Factbook from 1990 to 2025, cleaned into one format (in preparation), plus the history of travel advisory levels we keep.'],
    ['Freshness you can plan on', 'Monthly or weekly files, a change file that shows what moved since the last delivery, and a refresh schedule written into the license.'],
    ['Business-day calendars', 'Working days for 650+ national and regional calendars in 38 countries, including China’s make-up workdays, for payroll, HR and logistics.'],
    ['Files that drop into your stack', 'CSV, JSON Lines and Parquet with stable field keys, one row per fact, delivered by download link or to your cloud bucket.'],
  ],

  packH: 'Sources in the pack',
  packP: 'Only facts whose license allows commercial use go in. Rows under an attribution license (CC BY, the UK and Canadian open government licences and similar) keep their citation text, so you can meet the credit requirement in your product.',
  thSource: 'Source', thLicense: 'License', thRows: 'Facts',
  openLabel: 'no conditions',
  sample: (kb) => `Download a free sample (CSV, ${kb} KB)`,
  sampleNote: 'Every resale-safe fact for Japan, Germany, Brazil and Kenya, with license and source columns.',

  outH: 'What is left out, and why',
  out: (x) => [
    `${x.thirdParty} World Bank figures that the Bank compiles from other publishers (IMF, ITU, WHO, SIPRI and UN agencies) whose own terms limit resale. Where the CIA World Factbook has the same field, its public-domain figure is in the pack instead.`,
    `${x.wikidata} facts from Wikidata (current leaders, group memberships) until they are spot-checked.`,
    `${x.news} facts restated from news reports.`,
    'Cryptocurrency prices from CoinGecko, whose terms forbid redistribution.',
    `Sources we do not carry at all because their terms forbid resale or require share-alike: ${x.notCarried}.`,
  ],

  freeH: 'What stays free',
  freeP: 'The license takes nothing away. The website, the JSON API, the MCP server for AI assistants and the open snapshot stay free, with no key. A paid license adds rights, history and a delivery promise on top.',

  plansH: 'Plans and placeholder prices',
  plansNote: 'Estimates to test demand, in US dollars a year. Not quotes, and nothing can be bought yet.',
  plans: {
    team: ['Team', 'Internal use by one team: research, analysis, model evaluation, dashboards.'],
    company: ['Company', 'Use across your company, with the right to show and redistribute the data inside your own product.'],
    custom: ['Custom', 'Extracts, extra fields, other formats or delivery schedules built to your spec.'],
  },
  perYear: 'a year',
  quote: 'Quote on request',

  whoH: 'Who it is for',
  who: [
    'AI and agent companies that need cited, licensed facts for grounding and evaluation',
    'Edtech and test-prep publishers',
    'Travel, risk and security firms',
    'Payroll, HR and logistics software that needs business-day calendars',
    'Research teams and libraries',
  ],

  contactH: 'Tell us what you need',
  contact: 'Email <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a> with the fields, countries, years and formats you need, how often you want files, and how you plan to use the data. We reply to every message, and early replies shape the first release.',

  faqH: 'Quick answers',
  qa: (x) => [
    ['What is the Diplomatica bulk data license?', `A planned yearly license for the resale-safe Diplomatica country data as files: ${x.rows} facts on ${x.places} places from ${x.sources} sources, with written commercial rights, history and regular updates.`],
    ['Isn’t this data free already?', 'Yes. Every fact stays free on the website, the API, the MCP server and the open snapshot. The license is for commercial clarity, history, a refresh schedule and business-day calendars, delivered as files.'],
    ['Can I buy it now?', 'Not yet. Prices are placeholders and the license terms are being written. Email us to join the early list.'],
    ['Which formats are planned?', 'CSV, JSON Lines and Parquet, one row per fact with its period, source, license and link, plus a change file with each delivery.'],
  ],
};
