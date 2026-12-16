// Text for the brand guide and press kit (/brand/), in English and every translated
// language. Every language has the same keys as `en` (tests/brand.test.mjs checks).
// Translations were written with AI assistance and have not been reviewed by native
// speakers. `terms` and `contact` hold HTML written here (never taken from data).
import { EN } from './brand/en.js';
import { ES } from './brand/es.js';
import { ZH } from './brand/zh.js';
import { JA } from './brand/ja.js';
import { KO } from './brand/ko.js';
import { AR } from './brand/ar.js';
import { FR } from './brand/fr.js';
import { PT } from './brand/pt.js';
import { DE } from './brand/de.js';

const ALL = { en: EN, es: ES, zh: ZH, ja: JA, ko: KO, ar: AR, fr: FR, pt: PT, de: DE };
export const brandStrings = (lang) => ALL[lang] ?? EN;
export const BRAND_LANGS = Object.keys(ALL);
