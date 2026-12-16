// Numbers, money, dates and units in each language, with the browser-standard Intl
// formatters (Unicode CLDR data, built into Node), so "1.4 billion" reads as
// "14億" in Japanese and "1,4 Mrd." in German without hand-written rules.
import { localeOf } from './locales.js';
import { strings } from './strings/index.js';

const cache = new Map();
const nf = (lang, opts) => {
  const key = `${lang}|${JSON.stringify(opts)}`;
  if (!cache.has(key)) cache.set(key, new Intl.NumberFormat(localeOf(lang).intl, opts));
  return cache.get(key);
};

export const num = (lang, n, digits = 2) => (n == null ? '' : nf(lang, { maximumFractionDigits: digits }).format(n));
export const pct = (lang, n, digits = 2) => nf(lang, { style: 'percent', maximumFractionDigits: digits }).format(n / 100);
export function usd(lang, n) {
  if (Math.abs(n) >= 1e6) return nf(lang, { style: 'currency', currency: 'USD', notation: 'compact', maximumSignificantDigits: 3 }).format(n);
  return nf(lang, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

// "2026-10" -> "octubre de 2026"; "2026-Q3" -> "T3 2026"; "2025" stays "2025".
export function period(lang, p) {
  if (!p) return null;
  const s = String(p);
  const loc = localeOf(lang).intl;
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return new Intl.DateTimeFormat(loc, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])));
  if ((m = s.match(/^(\d{4})-(\d{2})$/))) return new Intl.DateTimeFormat(loc, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(+m[1], +m[2] - 1, 1)));
  if ((m = s.match(/^(\d{4})-Q(\d)$/))) return strings(lang).units.quarter(m[2], m[1]);
  return s;
}

// A numeric observation as short text, in the field's unit. Units without a
// translation fall back to the number and the English unit.
export function value(lang, obs, f) {
  const n = obs?.value_num;
  if (n == null) return obs?.value_text ?? '';
  const U = strings(lang).units;
  const unit = obs.unit ?? f?.unit;
  switch (unit) {
    case 'USD': return usd(lang, n);
    case 'USD per month': return U.perMonth(usd(lang, n));
    case 'international $ (PPP) per month': return U.perMonthPpp(usd(lang, n));
    case 'level (1-4)': return U.level(n);
    case 'score (0-100)': return U.score(num(lang, n, 1));
    case 'people': return num(lang, n, 0);
    case 'percent': case '%': case 'percent of population': return pct(lang, n);
    case 'percent of GDP': return U.pctGdp(pct(lang, n));
    case 'percent of land area': return U.pctLand(pct(lang, n));
    case 'index': case null: case undefined: return num(lang, n);
    default: {
      const t = U[unit];
      return t ? t(num(lang, n, unit === 'sq km' ? 0 : 2), n) : `${num(lang, n)} ${unit}`;
    }
  }
}

// "a, b and c" in the language's own list style.
export const list = (lang, xs) => new Intl.ListFormat(localeOf(lang).intl, { style: 'long', type: 'conjunction' }).format(xs);

// A population rounded to the unit people say and search for: "83,5 millones",
// "8350万", "8350만". Empty below a million, where the exact figure reads fine.
export const roughCount = (lang, n) => (n >= 1e6 ? nf(lang, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }).format(n) : '');
