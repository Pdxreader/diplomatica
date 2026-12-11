// Title Case for English page titles and main headings (Jed, 2026-12-11: browser
// titles and each page's <h1> use Title Case; section headings and questions inside
// a page stay in sentence case). Shared by Base.astro, the pages and check-seo.mjs.
//
// Style (AP/Chicago headline style): capitalize every word except articles, short
// conjunctions and short prepositions, unless the word starts the title, ends it or
// follows a colon. Words that already carry capitals or digits (GDP, iPhone, USD,
// 2025, CO2) and units (km, kg) are left as they are.

const MINOR = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'as', 'at', 'by', 'in', 'of', 'off', 'on', 'per', 'to', 'up', 'via', 'vs', 'vs.', 'from', 'into', 'with', 'than', 'over', 'onto', 'upon']);
// Units, symbols and particles kept in lower case wherever they appear.
const KEEP = new Set(['km', 'sq', 'kg', 'kwh', 'mwh', 'gwh', 'twh', 'mm', 'cm', 'ha', 'tonnes', 'e.g.', 'i.e.', 'etc.', 'de', 'da', 'du', 'des', 'la', 'le', 'les', 'el', 'al', 'von', 'van', 'der', 'den', "d'"]);
// Particles only stay lower case inside names; as normal words they still capitalise.
const PARTICLES = new Set(['de', 'da', 'du', 'des', 'la', 'le', 'les', 'el', 'al', 'von', 'van', 'der', 'den']);

const capFirst = (w) => w.replace(/^([^\p{L}]*)(\p{Ll})/u, (_, p, c) => p + c.toUpperCase());

export function titleCase(s) {
  if (!s) return s;
  const parts = String(s).split(/(\s+)/);
  const words = parts.map((p, i) => (i % 2 ? null : p));
  const idx = words.map((w, i) => (w ? i : -1)).filter((i) => i >= 0);
  const first = idx[0], last = idx.at(-1);
  return parts.map((w, i) => {
    if (i % 2 || !w) return w;
    const prev = parts[i - 2] ?? '';
    const afterBreak = i === first || /[:?!—–]$/.test(prev) || /^[(“"']/.test(w) && i === first;
    const bare = w.toLowerCase().replace(/^[(“"'‘]+|[)”"'’,;:.!?]+$/g, '');
    // Leave words with capitals after the first letter, digits or symbols as written.
    if (/\p{Lu}/u.test(w.slice(1)) || /\d/.test(w) || /^[^\p{L}(“"'‘]/u.test(w)) return w;
    if (KEEP.has(bare) && !PARTICLES.has(bare)) return w;
    if (PARTICLES.has(bare) && /\p{Lu}/u.test(parts[i + 2]?.[0] ?? '') && /\p{Lu}/u.test(prev[0] ?? '') && !afterBreak) return w;
    if (!afterBreak && i !== last && MINOR.has(bare)) return w.toLowerCase() === w ? w : w;
    // Hyphenated words: capitalise each part (Low-Income, Twenty-First), but not minor ones.
    return w.split('-').map((p, j) => (j > 0 && MINOR.has(p.toLowerCase()) ? p : capFirst(p))).join('-');
  }).join('');
}

export const isTitleCase = (s) => titleCase(s) === s;
