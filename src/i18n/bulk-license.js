// Text for the planned bulk data license (/bulk-data-license/), in English and every
// translated language. Every language has the same keys as `en` (tests/bulk-license.test.mjs
// checks). Translations were written with AI assistance and have not been reviewed by
// native speakers.
import { EN } from './bulk-license/en.js';
import { ES } from './bulk-license/es.js';
import { ZH } from './bulk-license/zh.js';
import { JA } from './bulk-license/ja.js';
import { KO } from './bulk-license/ko.js';
import { AR } from './bulk-license/ar.js';
import { FR } from './bulk-license/fr.js';
import { PT } from './bulk-license/pt.js';
import { DE } from './bulk-license/de.js';

const ALL = { en: EN, es: ES, zh: ZH, ja: JA, ko: KO, ar: AR, fr: FR, pt: PT, de: DE };
export const bulkStrings = (lang) => ALL[lang] ?? EN;
export const BULK_LANGS = Object.keys(ALL);
