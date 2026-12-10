// Translated interface text, one file per language. Each file has the same shape as
// es.js; tests/i18n.test.mjs checks that every language has every key.
import es from './es.js';
import zh from './zh.js';
import ja from './ja.js';
import ko from './ko.js';
import ar from './ar.js';
import fr from './fr.js';
import pt from './pt.js';
import de from './de.js';

const ALL = { es, zh, ja, ko, ar, fr, pt, de };
export const strings = (lang) => ALL[lang];
export const translatedLangs = () => Object.keys(ALL);
