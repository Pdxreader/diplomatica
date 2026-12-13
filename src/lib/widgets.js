// Embeddable widgets: the data file behind the country fact card (/embed/country/), the
// list of ranking charts that can be embedded in each language, and the copy-and-paste
// code shown on /widgets/ and on country and ranking pages. The snippet is an iframe plus
// a plain credit line with a link, so the page that embeds it names the source and links
// back even where iframes are blocked.
import { getEntities, getField, getFields, getSources, getLicenses, getMedia, currentValues, formatNum, KEY_FACTS, SITE } from './data.js';
import { FACTBOOK, showPeriod } from './country-page.js';
import { strings } from '../i18n/strings/index.js';
import { placeName, capitalName } from '../i18n/names.js';
import { translatedRankKeys } from '../i18n/country.js';
import { value as fmtValue, period as fmtPeriod } from '../i18n/format.js';
import { localeOf, dirOf, langPath } from '../i18n/locales.js';
import { widgetStrings, WIDGET_LANGS } from '../i18n/widgets.js';

export { WIDGET_LANGS };
export const CARD_HEIGHT = 430;
export const RANK_HEIGHT = 560;
// Facts on the card, in order (labels as in KEY_FACTS).
const CARD_FACTS = ['Capital', 'Population', 'Area', 'GDP', 'GDP per person', 'Life expectancy'];

// Short license names for the card, which has room for a few words only.
const LICENSE_SHORT = {
  'public-domain-us-gov': 'Public domain', 'public-domain': 'Public domain', 'public-domain-dedication': 'Public domain',
  'cc0-1.0': 'CC0', 'cc0-community': 'CC0', 'cc-by-4.0': 'CC BY 4.0', 'cc-by-3.0-igo': 'CC BY 3.0 IGO',
  'ogl-uk-3.0': 'OGL v3', 'tw-ogdl-1.0': 'OGDL-TW 1.0', 'pcbs-terms': 'PCBS terms', 'wdi-third-party': 'World Bank terms', 'facts-cited': 'Cited facts',
};
export const licenseShort = (id) => LICENSE_SHORT[id] ?? getLicenses().get(id)?.name ?? id;
const sourceName = (obs) => {
  const s = getSources().get(obs.source_id);
  return obs.source_id === FACTBOOK ? 'CIA World Factbook' : s?.short_name ?? s?.publisher ?? obs.source_id;
};

// One fact row: label, value, and [period, source, license name, license URL]. Factbook
// values describe the final edition, so their period is its date.
function factRows(lang, e) {
  const S = lang === 'en' ? null : strings(lang);
  const v = currentValues(e.id);
  return KEY_FACTS.filter((k) => CARD_FACTS.includes(k.label)).map((k) => {
    const key = k.keys.find((x) => v.get(x) && (k.text || v.get(x).value_num != null)) ?? k.keys[0];
    const obs = v.get(key);
    if (!obs) return null;
    const f = getField(key);
    let text;
    if (key === 'government.capital') text = S ? capitalName(e, lang) : e.capital;
    else if (obs.value_num != null) text = S ? fmtValue(lang, obs, f) : formatNum(obs, f);
    if (!text) return null;
    const enLabel = key.endsWith('_ppp') && k.label.startsWith('GDP') ? `${k.label} (PPP)` : k.label;
    const label = S ? S.keyFacts[enLabel] ?? S.keyFacts[k.label] ?? enLabel : enLabel;
    // A capital's Factbook "period" can be the year it became the capital; the card
    // dates it by the edition instead, like the area.
    const p = (key === 'government.capital' ? null : obs.period) ?? obs.as_of;
    const lic = obs.license_id;
    return { key, label, text, period: p ? (S ? fmtPeriod(lang, p) : showPeriod(p)) : null, source: sourceName(obs), license: licenseShort(lic), licenseUrl: getLicenses().get(lic)?.url ?? null };
  }).filter(Boolean);
}

// The data file for one language: every place with its card facts. Small enough
// (one file per language) to stay well inside the hosting file limit.
const cache = new Map();
export function cardData(lang) {
  if (!cache.has(lang)) cache.set(lang, buildCardData(lang));
  return cache.get(lang);
}
export const hasCard = (lang, id) => Boolean(cardData(lang).countries[id]);
function buildCardData(lang) {
  const W = widgetStrings(lang);
  const countries = {}, licenses = {};
  for (const e of getEntities()) {
    const facts = factRows(lang, e);
    if (facts.length < 2) continue;
    const flag = getMedia(e.id).flag;
    countries[e.id] = {
      name: lang === 'en' ? e.name : placeName(e, lang),
      url: `${SITE}${langPath(lang, `/country/${e.id}/`)}`,
      flag: flag ? `${SITE}${flag.path}` : null,
      // [label, value, period, source, license name]; license URLs are in `licenses`.
      facts: facts.map((r) => { licenses[r.license] = r.licenseUrl; return [r.label, r.text, r.period, r.source, r.license]; }),
    };
  }
  return {
    lang, dir: dirOf(lang), locale: localeOf(lang).hreflang,
    text: { more: W.card.more('{name}'), via: W.card.via, missing: W.card.missing },
    licenses, countries,
  };
}

// Countries that have a card, in the language's alphabetical order.
export function cardCountries(lang) {
  const data = cardData(lang);
  const coll = new Intl.Collator(localeOf(lang).intl);
  return Object.entries(data.countries).map(([id, c]) => ({ id, name: c.name })).sort((a, b) => coll.compare(a.name, b.name));
}

// Rankings with an embed, per language. English has every public rankable field; the
// translated languages have their translated rankings.
export const rankEmbedKeys = (lang) => (lang === 'en'
  ? getFields().filter((f) => f.rankable && f.tier !== 'premium').map((f) => f.key)
  : [...translatedRankKeys(lang)]);
export const rankLabel = (lang, key) => (lang === 'en' ? getField(key).label : strings(lang).fields[key]);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const themeQs = (theme) => (theme && theme !== 'light' ? `theme=${theme}` : '');

export function countrySnippet(lang, e, theme) {
  const W = widgetStrings(lang);
  const n = lang === 'en' ? e.name : placeName(e, lang);
  const qs = [`c=${e.id}`, lang !== 'en' && `lang=${lang}`, themeQs(theme)].filter(Boolean).join('&amp;');
  return `<iframe src="${SITE}/embed/country/?${qs}" title="${esc(W.snipCountryTitle(n))}" width="100%" height="${CARD_HEIGHT}" style="border:0;max-width:520px" loading="lazy"></iframe>\n<p>${esc(W.snipSource)}: <a href="${SITE}${langPath(lang, `/country/${e.id}/`)}">${esc(W.snipCountryCredit(n))}</a></p>`;
}

export function rankSnippet(lang, key, theme) {
  const W = widgetStrings(lang);
  const l = rankLabel(lang, key);
  const qs = themeQs(theme);
  const src = `${SITE}/embed/${lang === 'en' ? '' : `${lang}/`}rank/${key}/${qs ? `?${qs}` : ''}`;
  return `<iframe src="${src}" title="${esc(W.snipRankTitle(l))}" width="100%" height="${RANK_HEIGHT}" style="border:0" loading="lazy"></iframe>\n<p>${esc(W.snipSource)}: <a href="${SITE}${langPath(lang, `/rank/${key}/`)}">${esc(W.snipRankCredit(l))}</a></p>`;
}
