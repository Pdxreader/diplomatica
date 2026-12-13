// Text for the embeddable widgets, in English and every translated language.
// Every language has the same keys as `en` (tests/widgets.test.mjs checks). Translations
// were written with AI assistance and have not been reviewed by native speakers.
// `terms` holds HTML written here (never taken from data).
import { EN } from './widgets/en.js';
import { ES } from './widgets/es.js';
import { ZH } from './widgets/zh.js';
import { JA } from './widgets/ja.js';
import { KO } from './widgets/ko.js';
import { AR } from './widgets/ar.js';
import { FR } from './widgets/fr.js';
import { PT } from './widgets/pt.js';
import { DE } from './widgets/de.js';

const ALL = { en: EN, es: ES, zh: ZH, ja: JA, ko: KO, ar: AR, fr: FR, pt: PT, de: DE };
export const widgetStrings = (lang) => ALL[lang] ?? EN;
export const WIDGET_LANGS = Object.keys(ALL);
