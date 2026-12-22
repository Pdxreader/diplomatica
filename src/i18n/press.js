// Text for Press and Updates (/press/), in English and every translated language.
// Every language has the same keys as `en` (tests/press.test.mjs checks). Translations
// were written with AI assistance and have not been reviewed by native speakers.
import { EN } from './press/en.js';
import { ES } from './press/es.js';
import { ZH } from './press/zh.js';
import { JA } from './press/ja.js';
import { KO } from './press/ko.js';
import { AR } from './press/ar.js';
import { FR } from './press/fr.js';
import { PT } from './press/pt.js';
import { DE } from './press/de.js';

const ALL = { en: EN, es: ES, zh: ZH, ja: JA, ko: KO, ar: AR, fr: FR, pt: PT, de: DE };
export const pressStrings = (lang) => ALL[lang] ?? EN;
export const PRESS_LANGS = Object.keys(ALL);
