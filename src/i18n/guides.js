// Text for the two guide pages, in English and every translated language:
//   cite: /how-to-cite-country-data/   ai: /country-facts-api-for-ai/
// Every language has the same keys as `en` (tests/guides.test.mjs checks). Translations
// were written with AI assistance and have not been reviewed by native speakers.
//
// Strings may hold HTML (they are written here, never taken from data). In links,
// href="@/..." points at the page in the reader's language (a translated page); plain
// href="/..." points at an English-only page such as /data/ or /teach/.
// Functions get worked examples built in src/lib/guides.js (ex: place, label, shown,
// approx, obs, src, lic, fact) and already formatted numbers.

import { EN } from './guides/en.js';
import { ES } from './guides/es.js';
import { ZH } from './guides/zh.js';
import { JA } from './guides/ja.js';
import { KO } from './guides/ko.js';
import { AR } from './guides/ar.js';
import { FR } from './guides/fr.js';
import { PT } from './guides/pt.js';
import { DE } from './guides/de.js';

const ALL = { en: EN, es: ES, zh: ZH, ja: JA, ko: KO, ar: AR, fr: FR, pt: PT, de: DE };
export const guideStrings = (lang) => ALL[lang] ?? EN;
export const GUIDE_LANGS = Object.keys(ALL);
