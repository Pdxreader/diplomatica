// Shared data for the two guide pages, in every language:
//   /how-to-cite-country-data/  (how to cite a country figure, with live worked examples)
//   /country-facts-api-for-ai/  (the MCP server, JSON API, Markdown and llms.txt for AI assistants)
// Text lives in src/i18n/guides.js. Worked examples quote real, cited observations, so the
// figures, years and sources on the pages always match the country pages and the API.
import { getEntity, currentValue, getField, getSources, getLicenses, fact, SITE, getEntities, publicFields } from './data.js';
import { BUILD_DATE } from './seo.js';
import { localeOf } from '../i18n/locales.js';
import { placeName } from '../i18n/names.js';
import { strings } from '../i18n/strings/index.js';
import { value as fmtValue } from '../i18n/format.js';

export const CITE_PATH = '/how-to-cite-country-data/';
export const AI_PATH = '/country-facts-api-for-ai/';
// Bump when the text of either page changes (dateModified in JSON-LD and the sitemap).
export const GUIDES_MODIFIED = '2026-12-18';

// The two worked examples: a World Bank estimate and a figure from the Factbook's final edition.
export const EXAMPLES = [
  { id: 'france-population', entity: 'france', field: 'people.population' },
  { id: 'japan-fertility', entity: 'japan', field: 'people.fertility_rate' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const QUOTES = { en: ['“', '”'], es: ['«', '»'], fr: ['« ', ' »'], pt: ['“', '”'], de: ['„', '“'], zh: ['“', '”'], ja: ['「', '」'], ko: ['“', '”'], ar: ['«', '»'] };
const q = (lang, s) => `${QUOTES[lang][0]}${s}${QUOTES[lang][1]}`;
const longDate = (lang, iso) => new Intl.DateTimeFormat(localeOf(lang).intl, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const MLA_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const ABNT_MONTHS = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
const dmy = (iso, months) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${months[m - 1]} ${y}`; };

// Words each citation style needs, per language. Month names and numbers come from Intl.
const WORDS = {
  en: { dataSet: 'Data set', retrieved: (d, u) => `Retrieved ${d}, from ${u}`, accessed: (d) => `Accessed ${d}` },
  es: { dataSet: 'Conjunto de datos', retrieved: (d, u) => `Recuperado el ${d} de ${u}`, accessed: (d) => `Consultado el ${d}` },
  fr: { dataSet: 'Jeu de données', retrieved: (d, u) => `Consulté le ${d}, à l’adresse ${u}`, accessed: (d) => `Consulté le ${d}` },
  pt: { dataSet: 'Conjunto de dados', retrieved: (d, u) => `Recuperado em ${d}, de ${u}`, accessed: (d) => `Acesso em ${d}` },
  de: { dataSet: 'Datensatz', retrieved: (d, u) => `Abgerufen am ${d}, von ${u}`, accessed: (d) => `Abgerufen am ${d}` },
  zh: { dataSet: '数据集', retrieved: (d, u) => `检索于${d}，来自 ${u}`, accessed: (d) => `访问于${d}` },
  ja: { dataSet: 'データセット', retrieved: (d, u) => `${d}取得, ${u}`, accessed: (d) => `${d}閲覧` },
  ko: { dataSet: '데이터 세트', retrieved: (d, u) => `${d} 검색, ${u}`, accessed: (d) => `${d} 접속` },
  ar: { dataSet: 'مجموعة بيانات', retrieved: (d, u) => `تم الاسترجاع في ${d}، من ${u}`, accessed: (d) => `تاريخ الاطلاع ${d}` },
};

// Each style returns HTML (titles in italics where the style wants them).
// p: { publisher, dataset, title, year, released, url, accessed }
const STYLES = {
  apa: (lang, p) => `${esc(p.publisher)}. (${p.year}). <em>${esc(p.title)}</em> [${WORDS[lang].dataSet}]. ${esc(p.dataset)}. ${esc(WORDS[lang].retrieved(longDate(lang, p.accessed), p.url))}`,
  mla: (lang, p) => `${esc(p.publisher)}. ${esc(q(lang, `${p.title}.`))} <em>${esc(p.dataset)}</em>, ${p.year}. <em>Diplomatica Factbook</em>, ${esc(p.url.replace(/^https:\/\//, ''))}. ${esc(WORDS[lang].accessed(lang === 'en' ? dmy(p.accessed, MLA_MONTHS) : longDate(lang, p.accessed)))}.`,
  chicago: (lang, p) => `${esc(p.publisher)}. ${esc(q(lang, `${p.title}.`))} ${esc(p.dataset)}, ${p.year}. Diplomatica Factbook. ${esc(WORDS[lang].accessed(longDate(lang, p.accessed)))}. ${esc(p.url)}.`,
  // GB/T 7714-2015 (China): [DB/OL] marks an online database; dates are ISO.
  gbt7714: (lang, p) => `${esc(p.publisher)}. ${esc(p.title)}[DB/OL]. ${esc(p.dataset)}. (${p.released})[${p.accessed}]. ${esc(p.url)}.`,
  // SIST 02 (Japan).
  sist02: (lang, p) => `${esc(p.publisher)}. ${esc(q(lang, p.title))}. ${esc(p.dataset)}. ${p.released}. ${esc(p.url)}, (参照 ${p.accessed}).`,
  // ABNT NBR 6023:2018 (Brazil): author in capitals, title in bold.
  abnt: (lang, p) => `${esc(p.publisher.toUpperCase())}. <strong>${esc(p.title)}</strong>. ${esc(p.dataset)}, ${p.year}. Disponível em: ${esc(p.url)}. Acesso em: ${dmy(p.accessed, ABNT_MONTHS)}.`,
  // ISO 690 (French and German practice).
  iso690fr: (lang, p) => `${esc(p.publisher.toUpperCase())}. <em>${esc(p.title)}</em> [en ligne]. ${esc(p.dataset)}. ${p.year}. [Consulté le ${longDate(lang, p.accessed)}]. Disponible à l’adresse : ${esc(p.url)}`,
  iso690de: (lang, p) => `${esc(p.publisher.toUpperCase())}, ${p.year}. <em>${esc(p.title)}</em> [online]. ${esc(p.dataset)}. [Zugriff am: ${longDate(lang, p.accessed)}]. Verfügbar unter: ${esc(p.url)}`,
};
// Styles shown in each language: the three international styles, then the local standard.
export const STYLE_ORDER = { en: ['apa', 'mla', 'chicago'], es: ['apa', 'mla', 'chicago'], ko: ['apa', 'mla', 'chicago'], ar: ['apa', 'mla', 'chicago'],
  zh: ['gbt7714', 'apa', 'mla', 'chicago'], ja: ['sist02', 'apa', 'mla', 'chicago'], pt: ['abnt', 'apa', 'mla', 'chicago'], fr: ['iso690fr', 'apa', 'mla', 'chicago'], de: ['iso690de', 'apa', 'mla', 'chicago'] };

// About 68.7 million / 6870万 / 68,7 Millionen.
export const approx = (lang, n) => new Intl.NumberFormat(localeOf(lang).intl, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }).format(n);

// One worked example in a language: the fact, the parts of its citation and each style.
export function example(lang, { id, entity, field }) {
  const e = getEntity(entity);
  const obs = currentValue(entity, field);
  const f = getField(field);
  const src = getSources().get(obs.source_id);
  const lic = getLicenses().get(obs.license_id);
  const F = fact(e, obs);
  const place = lang === 'en' ? e.name : placeName(e, lang);
  const label = lang === 'en' ? f.label : strings(lang).fields[field] ?? f.label;
  const parts = {
    publisher: src.publisher,
    dataset: src.dataset,
    title: `${label}: ${place}, ${obs.period}`,
    year: String(obs.as_of ?? obs.retrieved_at).slice(0, 4),
    released: obs.as_of,
    url: F.url,
    accessed: BUILD_DATE,
  };
  const shown = lang === 'en' ? (obs.unit === 'people' ? obs.value_num.toLocaleString('en-US') : `${obs.value_num} ${obs.unit}`) : fmtValue(lang, obs, f);
  return {
    id, entity: e, obs, fact: F, src, lic, place, label, shown, parts,
    approx: approx(lang, obs.value_num),
    styles: STYLE_ORDER[lang].map((s) => ({ id: s, html: STYLES[s](lang, parts) })),
  };
}

export const counts = () => ({ places: getEntities().length, fields: publicFields().length });

// The JSON of one fact, shortened for display on the AI page.
export function factJson() {
  const { entity, field } = EXAMPLES[0];
  const F = fact(getEntity(entity), currentValue(entity, field));
  const { note, ...rest } = F;
  return JSON.stringify(rest, null, 2);
}

export const MCP_URL = `${SITE}/mcp`;

// Every citation style for a language, for any set of parts (see example() for the shape).
export const citeStyles = (lang, parts) => STYLE_ORDER[lang].map((s) => ({ id: s, html: STYLES[s](lang, parts) }));

// Citation styles with placeholders, for pages that fill them in the browser (the dead-link
// fixer): the title and URL go where the markers are, and the build-date strings are swapped
// for today's date in the same formats (accessed.long, .mla, .abnt, .iso).
export const CITE_TITLE = '\u2060TITLE\u2060';
export const CITE_URL = 'https://\u2060URL\u2060';
export function citeTemplate(lang) {
  const src = getSources().get('cia-factbook-final');
  const parts = { publisher: src.publisher, dataset: src.dataset, title: CITE_TITLE, year: '2026', released: '2026-02-04', url: CITE_URL, accessed: BUILD_DATE };
  return {
    styles: citeStyles(lang, parts),
    accessed: { long: longDate(lang, BUILD_DATE), mla: dmy(BUILD_DATE, MLA_MONTHS), abnt: dmy(BUILD_DATE, ABNT_MONTHS), iso: BUILD_DATE },
    intl: localeOf(lang).intl, mlaMonths: MLA_MONTHS, abntMonths: ABNT_MONTHS,
  };
}
