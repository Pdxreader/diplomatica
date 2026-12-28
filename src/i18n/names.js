// Place and people names in each language.
//
//  - Countries and territories with an ISO code: Unicode CLDR region names, the
//    standard set browsers and operating systems use (Intl.DisplayNames, built into Node).
//  - Places with no ISO code of their own (oceans, the EU, Akrotiri, the Gaza Strip ...):
//    the hand-checked list below.
//  - Capitals and current leaders: Wikidata labels (CC0), fetched by
//    scripts/i18n/wikidata-names.mjs into data/i18n/wikidata-names.json.
// Anything missing falls back to the English name, so a page never breaks.
import fs from 'node:fs';
import path from 'node:path';
import { localeOf } from './locales.js';
import { capitalCity } from '../lib/place-notes.js';

// CLDR's long form of a few names reads like a legal title; these use its short form.
const SHORT = new Set(['HK', 'MO']);
// ISO codes that two of our entries share, so the code alone can't name them.
const SHARED = new Set(['PS', 'SJ']);

const MANUAL = {
  'akrotiri': { es: 'Akrotiri', zh: '亚克罗提利', ja: 'アクロティリ', ko: '아크로티리', ar: 'أكروتيري', fr: 'Akrotiri', pt: 'Akrotiri', de: 'Akrotiri' },
  'dhekelia': { es: 'Dhekelia', zh: '德凯利亚', ja: 'デケリア', ko: '데켈리아', ar: 'ديكيليا', fr: 'Dhekelia', pt: 'Dhekelia', de: 'Dekelia' },
  'arctic-ocean': { es: 'Océano Ártico', zh: '北冰洋', ja: '北極海', ko: '북극해', ar: 'المحيط المتجمد الشمالي', fr: 'Océan Arctique', pt: 'Oceano Ártico', de: 'Arktischer Ozean' },
  'atlantic-ocean': { es: 'Océano Atlántico', zh: '大西洋', ja: '大西洋', ko: '대서양', ar: 'المحيط الأطلسي', fr: 'Océan Atlantique', pt: 'Oceano Atlântico', de: 'Atlantischer Ozean' },
  'indian-ocean': { es: 'Océano Índico', zh: '印度洋', ja: 'インド洋', ko: '인도양', ar: 'المحيط الهندي', fr: 'Océan Indien', pt: 'Oceano Índico', de: 'Indischer Ozean' },
  'pacific-ocean': { es: 'Océano Pacífico', zh: '太平洋', ja: '太平洋', ko: '태평양', ar: 'المحيط الهادئ', fr: 'Océan Pacifique', pt: 'Oceano Pacífico', de: 'Pazifischer Ozean' },
  'southern-ocean': { es: 'Océano Austral', zh: '南冰洋', ja: '南極海', ko: '남극해', ar: 'المحيط الجنوبي', fr: 'Océan Austral', pt: 'Oceano Antártico', de: 'Südlicher Ozean' },
  'ashmore-and-cartier-islands': { es: 'Islas Ashmore y Cartier', zh: '阿什莫尔和卡捷群岛', ja: 'アシュモア・カルティエ諸島', ko: '애시모어 카르티에 제도', ar: 'جزر أشمور وكارتييه', fr: 'Îles Ashmore-et-Cartier', pt: 'Ilhas Ashmore e Cartier', de: 'Ashmore- und Cartierinseln' },
  'clipperton-island': { es: 'Isla Clipperton', zh: '克利珀顿岛', ja: 'クリッパートン島', ko: '클리퍼턴섬', ar: 'جزيرة كليبرتون', fr: 'Île de Clipperton', pt: 'Ilha de Clipperton', de: 'Clipperton-Insel' },
  'coral-sea-islands': { es: 'Islas del Mar del Coral', zh: '珊瑚海群岛', ja: 'コーラル・シー諸島', ko: '코랄해 제도', ar: 'جزر بحر المرجان', fr: 'Îles de la mer de Corail', pt: 'Ilhas do Mar de Coral', de: 'Korallenmeerinseln' },
  'european-union': { es: 'Unión Europea', zh: '欧洲联盟', ja: '欧州連合', ko: '유럽 연합', ar: 'الاتحاد الأوروبي', fr: 'Union européenne', pt: 'União Europeia', de: 'Europäische Union' },
  'gaza-strip': { es: 'Franja de Gaza', zh: '加沙地带', ja: 'ガザ地区', ko: '가자 지구', ar: 'قطاع غزة', fr: 'Bande de Gaza', pt: 'Faixa de Gaza', de: 'Gazastreifen' },
  'west-bank': { es: 'Cisjordania', zh: '约旦河西岸', ja: 'ヨルダン川西岸地区', ko: '요르단강 서안 지구', ar: 'الضفة الغربية', fr: 'Cisjordanie', pt: 'Cisjordânia', de: 'Westjordanland' },
  'jan-mayen': { es: 'Jan Mayen', zh: '扬马延岛', ja: 'ヤンマイエン島', ko: '얀마옌섬', ar: 'يان ماين', fr: 'Jan Mayen', pt: 'Jan Mayen', de: 'Jan Mayen' },
  'svalbard': { es: 'Svalbard', zh: '斯瓦尔巴群岛', ja: 'スヴァールバル諸島', ko: '스발바르 제도', ar: 'سفالبارد', fr: 'Svalbard', pt: 'Svalbard', de: 'Spitzbergen' },
  'navassa-island': { es: 'Isla de Navaza', zh: '纳弗沙岛', ja: 'ナヴァッサ島', ko: '나바사섬', ar: 'جزيرة نافاسا', fr: 'Île de la Navasse', pt: 'Ilha de Navassa', de: 'Navassa' },
  'paracel-islands': { es: 'Islas Paracelso', zh: '西沙群岛', ja: '西沙諸島', ko: '파라셀 제도', ar: 'جزر باراسيل', fr: 'Îles Paracels', pt: 'Ilhas Paracel', de: 'Paracel-Inseln' },
  'spratly-islands': { es: 'Islas Spratly', zh: '南沙群岛', ja: '南沙諸島', ko: '스프래틀리 군도', ar: 'جزر سبراتلي', fr: 'Îles Spratleys', pt: 'Ilhas Spratly', de: 'Spratly-Inseln' },
  'wake-island': { es: 'Isla Wake', zh: '威克岛', ja: 'ウェーク島', ko: '웨이크섬', ar: 'جزيرة ويك', fr: 'Île Wake', pt: 'Ilha Wake', de: 'Wake' },
  // Renamed Republic of Naoero in 2026 (UN notified 26 June 2026), and CLDR still has the old
  // name. Arabic as on the UN's page. Chinese keeps 瑙鲁 (state media, 4 Aug 2026) and
  // Japan's foreign ministry keeps ナウル (country page of 8 Sep 2026).
  'nauru': { es: 'Naoero', zh: '瑙鲁', ja: 'ナウル', ko: '나오에로', ar: 'ناويرو', fr: 'Naoero', pt: 'Naoero', de: 'Naoero' },
  'world': { es: 'El mundo', zh: '世界', ja: '世界', ko: '세계', ar: 'العالم', fr: 'Le monde', pt: 'O mundo', de: 'Die Welt' },
};

let wd;
const wikidata = () => {
  if (wd) return wd;
  const p = path.join(process.cwd(), 'data/i18n/wikidata-names.json');
  wd = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : { entities: {}, capitals: {}, people: {} };
  return wd;
};
export const wikidataMeta = () => { const { entities, capitals, people, ...meta } = wikidata(); return meta; };

const cldr = new Map();
function regionName(iso2, lang) {
  const key = `${lang}|${iso2}`;
  if (!cldr.has(key)) {
    let n = null;
    try { n = new Intl.DisplayNames([localeOf(lang).intl], { type: 'region', style: SHORT.has(iso2) ? 'short' : 'long', fallback: 'none' }).of(iso2) ?? null; } catch { n = null; }
    cldr.set(key, n);
  }
  return cldr.get(key);
}

export function placeName(e, lang) {
  if (!e || lang === 'en') return e?.name;
  return MANUAL[e.id]?.[lang]
    ?? (e.iso2 && !SHARED.has(e.iso2) ? regionName(e.iso2, lang) : null)
    ?? wikidata().entities[e.id]?.[lang]
    ?? e.name;
}

// Renamed countries: the heading that also carries the name people still search for.
const HEADINGS = {
  nauru: { en: 'Naoero (formerly Nauru)', es: 'Naoero (antes Nauru)', zh: '瑙鲁（Naoero）', ja: 'ナウル（Naoero）', ko: '나오에로(옛 나우루)', ar: 'ناويرو (ناورو سابقًا)', fr: 'Naoero (anciennement Nauru)', pt: 'Naoero (antigo Nauru)', de: 'Naoero (früher Nauru)' },
};
export const headingName = (e, lang = 'en') => HEADINGS[e?.id]?.[lang] ?? placeName(e, lang);

// Other names a renamed country is searched by: its old name in English and in this language.
export function formerNames(e, lang = 'en') {
  if (!e?.former_name) return [];
  const old = lang !== 'en' && e.iso2 ? regionName(e.iso2, lang) : null;
  return [...new Set([e.former_name, old, headingName(e, lang)])].filter((x) => x && x !== placeName(e, lang));
}

// The capital in this language when Wikidata's capital matches ours, else our English text.
export function capitalName(e, lang) {
  if (!e || !capitalCity(e)) return null;
  const clean = e.capital.replace(/\s*\(.*\)/, '').replace(/\.$/, '');
  if (lang === 'en') return clean;
  return wikidata().capitals[e.id]?.[lang] ?? clean;
}

// Leaders shown from sources other than Wikidata (the US page uses official US sites),
// with their Wikidata ids, so scripts/i18n/wikidata-names.mjs fetches their names too.
export const EXTRA_PEOPLE = { 'Donald J. Trump': 'Q22686', 'Gadi Eisenkot': 'Q796885', 'Mamitiana Rajaonarison': 'Q138678989', 'Saleumxay Kommasith': 'Q25999464',
  'Chris Thomas': 'Q112577965', 'Željka Cvijanović': 'Q5528031', 'Lyndon Farnham': 'Q12057510', 'Gerardo Giovagnoli': 'Q141538307', 'William Casali': 'Q141531158',
  'Luca Beccari': 'Q15998324', 'Aleksandar Čupić': 'Q142195374', 'Justina Shiroka Pula': 'Q124608726', 'Albin Kurti': 'Q441633',
  'Josep-Lluís Serrano Pentinat': 'Q93244592', 'Emmanuel Macron': 'Q3052772' };

// A person's name in this language, from their Wikidata id.
export const personName = (qid, lang, fallback) => (qid && wikidata().people[qid]?.[lang]) || fallback;
