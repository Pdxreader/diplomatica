// How each field's value is laid out on country pages, in Markdown and in the API.
//
// The Factbook stores most values as one run of text. Some of that text is really
// a list (parties, member organizations, natural resources), some is a list of
// shares that add up to about 100% (religions, export partners), and some is prose
// (background, economic overview). This module turns a stored value into display
// blocks, so every country page renders lists as lists and prose as paragraphs,
// without changing the stored observation.
//
// Block shapes:
//   { type: 'p', html }                       a paragraph
//   { type: 'ul' | 'ol', items: [html] }      a list (long lists get columns)
//   { type: 'shares', items: [{ label, pct, extra }] }   shares with a bar each
//   { type: 'dl', items: [{ label, blocks }] }           labelled sub-values
//   { type: 'note', html }                    a note under the value

// Fields whose text is a list, and how its items are separated.
// "lead" splits off an introductory clause before the first semicolon.
export const LIST_FIELDS = {
  'geography.natural_resources': { sep: ',' },
  'geography.natural_hazards': { sep: ';' },
  'geography.major_rivers': { sep: ';' },
  'geography.major_aquifers': { sep: ',' },
  'geography.major_watersheds': { sep: ',' },
  'geography.major_lakes': { sep: ';' },
  'people.major_urban_areas_population': { sep: ',', merge: /^[^\d]/ },
  'environment.environmental_issues': { sep: ';' },
  'environment.intl_agreements': { sep: ',' },
  'government.administrative_divisions': { sep: ',', lead: true },
  'government.dependent_areas': { sep: ',' },
  'government.political_parties': { sep: '<br>' },
  'government.intl_org_participation': { sep: ',' },
  'government.national_symbol_s': { sep: ',' },
  'government.national_color_s': { sep: ',' },
  'economy.agricultural_products': { sep: ',' },
  'economy.industries': { sep: ',', lead: true },
  'economy.exports_commodities': { sep: ',' },
  'economy.imports_commodities': { sep: ',' },
  'terrorism.terrorist_group_s': { sep: ';' },
  'transnational.illicit_drugs': { sep: ';' },
  'space.key_space_program_milestones': { sep: '<br>' },
};

// Fields whose text is "name share%, name share%, ...": drawn as share bars.
export const SHARE_FIELDS = new Set([
  'people.ethnic_groups', 'people.languages', 'people.religions',
  'economy.exports_partners', 'economy.imports_partners',
  'energy.electricity_generation_mix',
]);

// Long-form text fields, shown as readable paragraphs at full width.
export const PROSE_FIELDS = new Set([
  'intro.background', 'economy.economic_overview', 'space.space_program_overview',
  'military.note', 'geography.geography_note', 'people.demographic_profile',
  'government.government_note', 'people.people_note', 'communications.broadcast_media',
]);

// Capitalizes the first letter of a fragment, skipping any leading tags.
export const cap = (s) => String(s).replace(/^((?:<[^>]+>)*\s*)([a-z])/, (_, pre, c) => pre + c.toUpperCase());

// The Factbook writes surnames in capitals ("Emmanuel MACRON"). Title-case them for
// sentences, leaving Roman numerals and short acronyms alone.
export const nameCase = (s) => String(s).split(/(\([^)]*\))/).map((part) => (part.startsWith('(') ? part : part.replace(/\b([A-Z][A-Z'\-]+)\b/g, (w) => (/^[IVXLC]+$/.test(w) || w.length < 2 ? w : w.charAt(0) + w.slice(1).toLowerCase().replace(/([\-'])([a-z])/g, (_, p, c) => p + c.toUpperCase()))))).join('');

const strip = (s) => String(s ?? '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

// Splits on a separator, ignoring separators inside parentheses or brackets.
export function splitTop(text, sep) {
  if (sep === '<br>') return text.split(/(?:<br\s*\/?>)+/).map((s) => s.trim()).filter(Boolean);
  const out = [];
  let depth = 0, cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

// A trailing "(2023 est.)" or "(2017)" applies to the whole list, not its last item.
const TRAILING_PERIOD = /\s*\(((?:19|20)\d\d(?:[-–]\d{2,4})?(?:\s*est\.)?)\)\s*$/;

function listBlocks(text, rule) {
  let body = text, lead = null, period = null;
  // Factbook "note" paragraphs sometimes follow the list after a blank line.
  const tail = body.split(/<br>\s*<br>/);
  body = tail.shift();
  const m = body.match(TRAILING_PERIOD);
  if (m) { period = m[1]; body = body.slice(0, m.index); }
  if (rule.lead && body.includes(';')) {
    const i = body.indexOf(';');
    lead = body.slice(0, i).trim();
    body = body.slice(i + 1).trim();
  }
  let items = splitTop(body, rule.sep).map((s) => s.replace(/^and\s+/, '').replace(/[.;,]$/, '').trim()).filter(Boolean);
  // Rejoin pieces that belong to the previous item ("WASHINGTON, D.C. (capital)").
  if (rule.merge) items = items.reduce((acc, it) => (acc.length && rule.merge.test(it) ? [...acc.slice(0, -1), `${acc.at(-1)}, ${it}`] : [...acc, it]), []);
  items = items.map(cap);
  if (items.length < 3) return null;
  const blocks = [];
  if (lead) blocks.push({ type: 'p', html: lead.charAt(0).toUpperCase() + lead.slice(1) + ':' });
  blocks.push({ type: 'ul', items, columns: items.length >= 12 });
  if (period) blocks.push({ type: 'note', html: `Data year: ${period}` });
  for (const t of tail) if (t.trim()) blocks.push({ type: 'note', html: t.trim() });
  return blocks;
}

const SHARE_ITEM = /^(.*?)\s+(<?\s*-?[\d.]+)%\s*(.*)$/;

function shareBlocks(text) {
  let body = text, period = null;
  const m = body.match(TRAILING_PERIOD);
  if (m) { period = m[1]; body = body.slice(0, m.index); }
  const parts = splitTop(body, ',');
  const items = [];
  for (const p of parts) {
    const s = p.match(SHARE_ITEM);
    if (!s) return null;
    const pct = parseFloat(s[2].replace(/[<\s]/g, ''));
    if (Number.isNaN(pct)) return null;
    items.push({ label: s[1].trim(), pct, shown: `${s[2].replace(/\s/g, '')}%`, extra: s[3].trim() || null });
  }
  if (items.length < 2) return null;
  const blocks = [{ type: 'shares', items }];
  if (period) blocks.push({ type: 'note', html: `Data year: ${period}` });
  return blocks;
}

const NOTE_N = /^<strong>\s*note \d+\s*:?\s*<\/strong>\s*:?\s*/i;
function proseBlocks(text) {
  const paras = text.split(/(?:<br>\s*){2,}|<br>(?=\s*<strong>)/).map((s) => s.trim()).filter(Boolean);
  // "note 1: ... note 2: ..." is a numbered list, not prose.
  if (paras.length >= 2 && paras.every((p) => NOTE_N.test(p))) return [{ type: 'ol', items: paras.map((p) => cap(p.replace(NOTE_N, ''))) }];
  return paras.map((html) => ({ type: 'p', html: cap(html) }));
}

function textBlocks(key, text) {
  if (!text) return [];
  if (Array.isArray(text)) return [{ type: 'ul', items: text }];
  const rule = LIST_FIELDS[key];
  if (rule) { const b = listBlocks(text, rule); if (b) return b; }
  if (SHARE_FIELDS.has(key)) { const b = shareBlocks(text); if (b) return b; }
  return proseBlocks(text);
}

// Value object ({ text, items, list, note }) to display blocks.
export function valueBlocks(key, v) {
  if (v == null) return [];
  if (typeof v !== 'object') return [{ type: 'p', html: String(v) }];
  const blocks = [...textBlocks(key, v.text)];
  if (Array.isArray(v.list) && v.list.length) blocks.push({ type: v.ordered ? 'ol' : 'ul', items: v.list, columns: v.list.length >= 12 });
  if (v.items?.length) {
    blocks.push({
      type: 'dl',
      items: v.items.map((it) => ({ label: it.label, blocks: subBlocks(key, it) })),
    });
  }
  if (v.note) blocks.push({ type: 'note', html: `<strong>Note:</strong> ${v.note.replace(/^<strong>note[^<]*<\/strong>\s*/i, '')}` });
  return blocks;
}

// Sub-items reuse the parent's list rule (e.g. "party to: A, B, C").
function subBlocks(key, it) {
  const rule = LIST_FIELDS[key];
  const out = [];
  if (it.text) {
    const b = rule ? listBlocks(it.text, rule) : null;
    out.push(...(b ?? [{ type: 'p', html: it.text }]));
  }
  if (Array.isArray(it.list)) out.push({ type: 'ul', items: it.list });
  if (it.items?.length) out.push({ type: 'dl', items: it.items.map((x) => ({ label: x.label, blocks: subBlocks(key, x) })) });
  if (it.note) out.push({ type: 'note', html: it.note });
  return out;
}

// Machine-friendly list form of a value, for the API (null when the value is not a list).
export function valueList(key, v) {
  if (!v || typeof v !== 'object') return null;
  if (Array.isArray(v.list)) return v.list.map(strip);
  const blocks = textBlocks(key, v.text);
  const shares = blocks.find((b) => b.type === 'shares');
  if (shares) return shares.items.map((i) => ({ name: strip(i.label), percent: i.pct, ...(i.extra ? { note: strip(i.extra) } : {}) }));
  const ul = blocks.find((b) => b.type === 'ul');
  return ul ? ul.items.map(strip) : null;
}

// Plain text of the value's comparable content, used to hide exact repeats
// (the Factbook prints climate, land use and urbanization in two sections).
export const fingerprint = (v) => strip(JSON.stringify(v ?? ''));
