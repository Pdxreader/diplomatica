// Population and its source in the home page graphics, in the reader's language.
import { currentValue, getSources, getLicenses } from '../../lib/data.js';
import { localeOf } from '../../i18n/locales.js';

const cache = new Map();
// "123 million", "1,46 mil millones", "1.2億": compact long form, 3 significant digits.
export function popShort(lang, n) {
  if (!cache.has(lang)) cache.set(lang, new Intl.NumberFormat(localeOf(lang).intl, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 }));
  return n < 1e5 ? new Intl.NumberFormat(localeOf(lang).intl).format(n) : cache.get(lang).format(n);
}
export const population = (id) => currentValue(id, 'people.population');
// "World Bank, 2025"
export function sourceOf(obs) {
  const s = getSources().get(obs.source_id);
  return `${s?.short_name ?? s?.publisher ?? obs.source_id}, ${obs.period}`;
}
// "World Bank, World Development Indicators, 2025 (CC BY 4.0)" for each distinct source.
export function sourceNotes(obsList) {
  const seen = new Map();
  for (const o of obsList) {
    if (!o) continue;
    const s = getSources().get(o.source_id);
    const l = getLicenses().get(o.license_id);
    const text = `${s?.publisher ?? o.source_id}, ${s?.dataset ?? ''}, ${o.period} (${l?.name ?? o.license_id})`.replace(/, ,/g, ',');
    seen.set(text, true);
  }
  return [...seen.keys()].join('; ');
}
