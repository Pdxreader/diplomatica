// World Finance in every language: the section's strings (one file per language with
// the same keys as en.js), number/date formatting through Intl, localized currency
// names (Unicode CLDR via Intl.DisplayNames) and translated coin guides
// (data/i18n/finance/{lang}.json, English when a text is missing).
import fs from 'node:fs';
import path from 'node:path';
import { localeOf } from '../locales.js';
import { placeName } from '../names.js';
import en from './en.js';
import es from './es.js';
import zh from './zh.js';
import ja from './ja.js';
import ko from './ko.js';
import ar from './ar.js';
import fr from './fr.js';
import pt from './pt.js';
import de from './de.js';

const ALL = { en, es, zh, ja, ko, ar, fr, pt, de };
export const fin = (lang) => ALL[lang] ?? en;
export const finLangs = () => Object.keys(ALL);
const loc = (lang) => (lang === 'en' ? 'en-US' : localeOf(lang).intl);

// ---------- numbers ----------
const nfCache = new Map();
const nf = (lang, opts) => { const k = `${lang}|${JSON.stringify(opts)}`; if (!nfCache.has(k)) nfCache.set(k, new Intl.NumberFormat(loc(lang), opts)); return nfCache.get(k); };
const rateDigits = (a) => (a >= 1000 ? 2 : a >= 100 ? 3 : a >= 1 ? 4 : a >= 0.01 ? 5 : 8);
export function fmtRate(lang, n) {
  if (n == null || !Number.isFinite(n)) return '';
  const d = rateDigits(Math.abs(n));
  return nf(lang, { maximumFractionDigits: d, minimumFractionDigits: Math.min(2, d) }).format(n);
}
export function fmtUsd(lang, n, { compact = false } = {}) {
  if (n == null || !Number.isFinite(n)) return '';
  const a = Math.abs(n);
  if (lang === 'en') {
    if (compact && a >= 1e6) for (const [v, s] of [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million']]) if (a >= v) return `$${(n / v).toLocaleString('en-US', { maximumFractionDigits: 2 })}${s}`;
    const d = a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : 8;
    return `$${n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: a >= 1 && a < 1000 ? 2 : 0 })}`;
  }
  if (compact && a >= 1e6) return nf(lang, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n);
  const d = a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : 8;
  return nf(lang, { style: 'currency', currency: 'USD', maximumFractionDigits: d, minimumFractionDigits: a >= 1 && a < 1000 ? 2 : 0 }).format(n);
}
export function fmtPct(lang, n) {
  if (n == null || !Number.isFinite(n)) return '';
  const a = Math.abs(n), d = a >= 100 ? 0 : a >= 10 ? 1 : 2;
  if (lang === 'en') return `${n > 0 ? '+' : n < 0 ? '−' : ''}${a.toFixed(d)}%`;
  return nf(lang, { style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: d, maximumFractionDigits: d }).format(n / 100).replace('-', '−');
}
export function fmtCount(lang, n) {
  if (n == null) return '';
  if (lang === 'en') return n >= 1e9 ? `${(n / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 })} billion` : n >= 1e6 ? `${(n / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} million` : Math.round(n).toLocaleString('en-US');
  return n >= 1e6 ? nf(lang, { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2 }).format(n) : nf(lang, { maximumFractionDigits: 0 }).format(n);
}
export const fmtInt = (lang, n) => nf(lang, { maximumFractionDigits: 3 }).format(n);

// ---------- dates ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function fmtDate(lang, iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (lang === 'en') return `${d} ${MONTHS[m - 1]} ${y}`;
  return new Intl.DateTimeFormat(loc(lang), { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}
export const fmtDateTime = (lang, iso) => (iso && iso.length > 10 ? `${fmtDate(lang, iso)}, ${iso.slice(11, 16)} UTC` : fmtDate(lang, iso));

// ---------- names ----------
const dnCache = new Map();
// A currency's name in the language (CLDR), or the catalog's English name.
export function currencyName(lang, c) {
  if (lang === 'en') return c.name;
  if (!dnCache.has(lang)) dnCache.set(lang, new Intl.DisplayNames([loc(lang)], { type: 'currency', fallback: 'none' }));
  let n = null;
  try { n = dnCache.get(lang).of(c.code); } catch { n = null; }
  return n && n !== c.code ? n : c.name;
}
// The same, with a capital first letter (titles, headings, table cells, sentence starts).
export const capName = (lang, c) => { const n = currencyName(lang, c); return n.charAt(0).toLocaleUpperCase(loc(lang)) + n.slice(1); };
export const place = (lang, e) => (lang === 'en' ? e.name : placeName(e, lang));
export const list = (lang, xs) => new Intl.ListFormat(loc(lang), { style: 'long', type: 'conjunction' }).format(xs);

// ---------- coin guides ----------
const coinCache = new Map();
const coinData = (lang) => {
  if (!coinCache.has(lang)) {
    const f = path.join(process.cwd(), `data/i18n/finance/${lang}.json`);
    coinCache.set(lang, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
  }
  return coinCache.get(lang);
};
// One translated text of a coin: about, created_by, supply_cap (per coin), kind and
// consensus (shared phrases, keyed by the English text). English when missing.
export function coinText(lang, c, key) {
  const en = c[key];
  if (lang === 'en' || en == null) return en;
  const D = coinData(lang);
  if (key === 'kind' || key === 'consensus') return D[key]?.[en] ?? en;
  const tr = D.coins?.[c.id]?.[key];
  if (tr) return tr;
  // Names joined by "and" only need the conjunction translated.
  if (key === 'created_by') return en.replace(/ and /g, AND[lang] ?? ' and ');
  // "21 million BTC", "about 50 billion XLM": format the number in the language.
  if (key === 'supply_cap') {
    const m = en.match(/^(about )?([\d.]+) (million|billion) (\w+)$/);
    if (m) return `${m[1] ? ABOUT[lang] ?? 'about ' : ''}${fmtCount(lang, Number(m[2]) * (m[3] === 'million' ? 1e6 : 1e9))}${OF[lang] ?? ' '}${m[4]}`;
  }
  return en;
}
const AND = { es: ' y ', fr: ' et ', pt: ' e ', de: ' und ', zh: '和', ja: '、', ko: ', ', ar: ' و' };
const OF = { es: ' de ', fr: ' de ', pt: ' de ' };
const ABOUT = { es: 'unos ', fr: 'environ ', pt: 'cerca de ', de: 'etwa ', zh: '约 ', ja: '約', ko: '약 ', ar: 'نحو ' };
