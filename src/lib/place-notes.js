// Plain facts for places the number-based answers skip: places with no permanent
// population (the Factbook gives text, not a number) and places with no official
// capital. Used by the English and translated country pages, so every language
// answers "What is the population of Antarctica?" and "What is the capital of Tokelau?"
// from the same cited Factbook value.

import { currentValues } from './data.js';

const strip = (s) => (s ?? '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const num = (s) => Number(String(s).replace(/,/g, ''));

// { obs, uninhabited, summer, winter, note } or null when the place has a numeric
// population or the Factbook text does not say plainly that nobody lives there.
export function noPopulation(e) {
  const obs = currentValues(e.id).get('people.population');
  if (!obs || obs.value_num != null || !obs.value) return null;
  const total = strip(obs.value.items?.find((i) => /^total$/i.test(i.label))?.text ?? obs.value.text ?? '');
  const uninhabited = /^uninhabited\b/i.test(total);
  if (!uninhabited && !/^no (permanent|indigenous) inhabitants\b/i.test(total)) return null;
  const seasons = total.match(/approximately ([\d,]+) in summer to ([\d,]+) in winter/i);
  return {
    obs,
    uninhabited,
    summer: seasons ? num(seasons[1]) : null,
    winter: seasons ? num(seasons[2]) : null,
    // English-only detail from the Factbook ("personnel maintain and operate the airfield").
    note: strip(obs.value.note ?? '').length <= 160 ? strip(obs.value.note ?? '') : '',
  };
}

// Places named in these answers, in each translated language.
const PLACES = {
  London: { es: 'Londres', fr: 'Londres', pt: 'Londres', de: 'London', zh: '伦敦', ja: 'ロンドン', ko: '런던', ar: 'لندن' },
  'the Yaren District': { es: 'el distrito de Yaren', fr: 'le district de Yaren', pt: 'o distrito de Yaren', de: 'den Distrikt Yaren', zh: '亚伦区', ja: 'ヤレン地区', ko: '야렌 구', ar: 'مقاطعة يارين' },
};
export const placeIn = (name, lang) => (lang === 'en' ? name : PLACES[name]?.[lang] ?? name);

// Places without a capital city in the usual sense, from the Factbook capital field:
// { obs, rotating } (Tokelau), { obs, offices } (Nauru: "government offices in the
// Yaren District") or { obs, from } (British Indian Ocean Territory: "administered from
// London"). Null for everywhere else.
export function noCapital(e) {
  const obs = currentValues(e.id).get('government.capital');
  const name = strip(obs?.value?.items?.find((i) => i.label === 'name')?.text ?? '');
  const note = strip(obs?.value?.note ?? obs?.value?.text ?? '');
  if (!e.capital && /no designated, official capital/i.test(note)) return { obs, rotating: /rotates/i.test(note) };
  const offices = name.match(/^no official capital; government offices in (the [A-Z][\w ]+?)$/);
  if (offices) return { obs, offices: offices[1] };
  const from = name.match(/^administered from ([A-Z]\w+)/);
  if (from) return { obs, from: from[1] };
  return null;
}

// The capital as a city name, or null for the places above ("no official capital",
// "administered from London"), so sentences never read "its capital is no official capital".
export const capitalCity = (e) => (e.capital && !noCapital(e) ? e.capital : null);
