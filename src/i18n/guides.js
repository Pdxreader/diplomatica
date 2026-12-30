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

import { EN as EN2 } from './guides/more/en.js';
import { ES as ES2 } from './guides/more/es.js';
import { ZH as ZH2 } from './guides/more/zh.js';
import { JA as JA2 } from './guides/more/ja.js';
import { KO as KO2 } from './guides/more/ko.js';
import { AR as AR2 } from './guides/more/ar.js';
import { FR as FR2 } from './guides/more/fr.js';
import { PT as PT2 } from './guides/more/pt.js';
import { DE as DE2 } from './guides/more/de.js';

// The list guides (largest economies, most populous countries ...), under the key `lists`.
import { EN as EN3 } from './guides/lists/en.js';
import { ES as ES3 } from './guides/lists/es.js';
import { ZH as ZH3 } from './guides/lists/zh.js';
import { JA as JA3 } from './guides/lists/ja.js';
import { KO as KO3 } from './guides/lists/ko.js';
import { AR as AR3 } from './guides/lists/ar.js';
import { FR as FR3 } from './guides/lists/fr.js';
import { PT as PT3 } from './guides/lists/pt.js';
import { DE as DE3 } from './guides/lists/de.js';

// The dead-link fixer (/fix-cia-world-factbook-links/), under the key `fixlinks`.
import { EN as EN4 } from './guides/fixlinks/en.js';
import { ES as ES4 } from './guides/fixlinks/es.js';
import { ZH as ZH4 } from './guides/fixlinks/zh.js';
import { JA as JA4 } from './guides/fixlinks/ja.js';
import { KO as KO4 } from './guides/fixlinks/ko.js';
import { AR as AR4 } from './guides/fixlinks/ar.js';
import { FR as FR4 } from './guides/fixlinks/fr.js';
import { PT as PT4 } from './guides/fixlinks/pt.js';
import { DE as DE4 } from './guides/fixlinks/de.js';

// The audit of the final CIA World Factbook (/cia-world-factbook-errors/), under the key `errors`.
import { EN as EN5 } from './guides/errors/en.js';
import { ES as ES5 } from './guides/errors/es.js';
import { ZH as ZH5 } from './guides/errors/zh.js';
import { JA as JA5 } from './guides/errors/ja.js';
import { KO as KO5 } from './guides/errors/ko.js';
import { AR as AR5 } from './guides/errors/ar.js';
import { FR as FR5 } from './guides/errors/fr.js';
import { PT as PT5 } from './guides/errors/pt.js';
import { DE as DE5 } from './guides/errors/de.js';

// The first two guides (cite, ai) and the later reference guides, merged per language.
const ALL = Object.fromEntries(Object.entries({ en: [EN, EN2, EN3, EN4, EN5], es: [ES, ES2, ES3, ES4, ES5], zh: [ZH, ZH2, ZH3, ZH4, ZH5], ja: [JA, JA2, JA3, JA4, JA5], ko: [KO, KO2, KO3, KO4, KO5], ar: [AR, AR2, AR3, AR4, AR5], fr: [FR, FR2, FR3, FR4, FR5], pt: [PT, PT2, PT3, PT4, PT5], de: [DE, DE2, DE3, DE4, DE5] }).map(([l, parts]) => [l, Object.assign({}, ...parts)]));
export const guideStrings = (lang) => ALL[lang] ?? ALL.en;
export const GUIDE_LANGS = Object.keys(ALL);
