// Active military personnel as a number, read from the Factbook's
// "Military and security personnel strengths" text (final edition, mostly 2025 figures).
// Returns { value, text } or null when the text gives no clear national total.
//
//   "approximately 75,000 active-duty Armed Forces (45,000 Army; ...)" -> 75000
//   "approximately 40-50,000 active ..."                               -> 45000 (midpoint of a range)
//   "estimated 850,000-1 million active Defense Forces"                -> 925000
//   "approximately 2 million active ..."                               -> 2000000
// Places left out on purpose: forces that are police or a public-security ministry
// rather than a military (Costa Rica, Panama, Palestinian security forces), a mostly
// militia/reserve total (Switzerland), and texts with no single figure.
export const MILITARY_EXCLUDE = new Set(['world', 'switzerland', 'costa-rica', 'panama', 'west-bank', 'gaza-strip', 'afghanistan', 'georgia', 'haiti', 'sudan']);
const LEAD = /^(?:(?:limited available information|available information varies(?: widely)?|information (?:varies|is limited)(?: widely)?|information limited and varied|estimates vary)\s*;\s*|(?:the [A-Z][\w ]{1,40}? has |(?:an |the )?estimated |approximately |about |around |roughly |nearly |some |up to |as many as |more than |over )\s*)+/i;

export function activePersonnel(text, id = '') {
  if (!text || MILITARY_EXCLUDE.has(id)) return null;
  const t = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const head = t.replace(LEAD, '');
  const m = head.match(/^(\d[\d,.]*)(?:\s*[-–]\s*(\d[\d,.]*))?(?:\s+(million|thousand))?\b(.{0,70})/i);
  if (!m) return null;
  const after = m[4].split(/[;(]/)[0];
  if (!/active|personnel|troops|forces?\b|army|military/i.test(after) || /police|public security|ministry of interior/i.test(after)) return null;
  const n = (s) => Number(s.replace(/,/g, ''));
  let a = n(m[1]), b = m[2] ? n(m[2]) : null;
  const scale = /million/i.test(m[3] ?? '') ? 1e6 : /thousand/i.test(m[3] ?? '') ? 1e3 : 1;
  if (scale > 1) { if (b != null) b *= scale; if (a < 1000) a *= scale; }
  // "40-50,000": the first number shares the second's thousands.
  if (b != null && a < 1000 && b >= 1000) a *= 1000;
  const v = Math.round(b != null ? (a + b) / 2 : a);
  return v > 0 && Number.isFinite(v) ? { value: v, range: b != null } : null;
}

// Military spending as a share of GDP, read from the Factbook's
// "Military expenditures" text: "2.1% of GDP (2025 est.)" -> { value: 2.1, year: '2025' }.
// Texts without a figure ("not available", prose) return null.
export function expenditurePct(text) {
  const m = String(text ?? '').replace(/<[^>]+>/g, '').trim().match(/^(\d+(?:\.\d+)?)% of GDP \((\d{4})(?: est\.)?\)$/);
  return m ? { value: Number(m[1]), year: m[2], estimate: /est\./.test(text) } : null;
}
