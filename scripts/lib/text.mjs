// Text helpers shared by the importers and the site.

const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', deg: '°', hellip: '…', middot: '·',
};

// Decodes HTML entities, including accented letters like &eacute; and &ccedil;.
export function decodeEntities(s) {
  return String(s ?? '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    if (NAMED[e.toLowerCase()]) return NAMED[e.toLowerCase()];
    const accent = e.match(/^([a-z])(acute|grave|circ|uml|tilde|cedil|ring|slash|caron)$/i);
    if (accent) {
      const marks = { acute: '́', grave: '̀', circ: '̂', uml: '̈', tilde: '̃', cedil: '̧', ring: '̊', caron: '̌' };
      if (accent[2] === 'slash') return accent[1] === 'O' ? 'Ø' : accent[1] === 'o' ? 'ø' : m;
      return (accent[1] + marks[accent[2].toLowerCase()]).normalize('NFC');
    }
    if (e === 'szlig') return 'ß';
    if (e.toLowerCase() === 'aelig') return e[0] === 'A' ? 'Æ' : 'æ';
    return m;
  });
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Reduces source HTML to a safe subset: <strong>, <em> and <br>. Everything else is text.
export function cleanHtml(input) {
  let s = String(input ?? '');
  s = s.replace(/<\s*\/?\s*p\s*[^>]*>/gi, '\n\n')
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\s*(\/?)\s*b\s*>/gi, '<$1strong>')
    .replace(/<\s*(\/?)\s*i\s*>/gi, '<$1em>');
  const parts = s.split(/(<\/?(?:strong|em)>)/i);
  const out = parts.map((p) => (/^<\/?(?:strong|em)>$/i.test(p) ? p.toLowerCase() : escapeHtml(decodeEntities(p.replace(/<[^>]*>/g, '')))));
  return out.join('')
    .replace(/<(strong|em)>\s*<\/\1>/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .replace(/\n/g, '<br>');
}

// Plain text from cleaned HTML.
export function toPlain(html) {
  return decodeEntities(String(html ?? '').replace(/<br>/g, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').trim();
}

export function slugify(s) {
  return decodeEntities(String(s))
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const SCALE = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };

// Parses the leading quantity of a Factbook value such as "$3.732 trillion (2024 est.)".
export function parseQuantity(text) {
  const t = String(text ?? '');
  const year = (t.match(/\((?:[^)]*?)((?:19|20)\d{2})(?:\s*est\.?)?\)/) || [])[1];
  const m = t.match(/^\s*(-?)\s*(\$)?\s*(-?[\d,]*\.?\d+)\s*(thousand|million|billion|trillion)?\s*(%|sq km|years|km)?/i);
  if (!m) return { value: null, unit: null, year: year ? Number(year) : null };
  let value = Number(m[3].replace(/,/g, '')) * (m[4] ? SCALE[m[4].toLowerCase()] : 1);
  if (m[1] === '-') value = -value;
  const unit = m[2] ? 'USD' : m[5] ? m[5].toLowerCase() : null;
  return { value: Number.isFinite(value) ? value : null, unit, year: year ? Number(year) : null };
}
