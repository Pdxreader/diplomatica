// Each country as Markdown, for AI agents and LLM tools that prefer text to HTML.
import { getEntities, getEntity, getField, getSources, currentValues, plainValue, formatNum, pageUrl, CATEGORIES, KIND_LABEL, SITE } from '../../lib/data.js';
import { quickAnswers } from '../../lib/answers.js';

export function getStaticPaths() {
  return getEntities().map((e) => ({ params: { id: e.id } }));
}

function lines(v, depth = 0) {
  if (v == null) return [];
  const paras = (t) => String(t).split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (typeof v !== 'object') return depth ? [paras(v).join(' ')] : paras(v);
  const out = [];
  if (v.text) out.push(...(depth ? [paras(v.text).join(' ')] : paras(v.text)));
  for (const [k, x] of Object.entries(v)) {
    if (k === 'text' || k === 'note') continue;
    const sub = lines(x, depth + 1);
    if (sub.length === 1) out.push(`${'  '.repeat(depth)}- ${k}: ${sub[0]}`);
    else if (sub.length) out.push(`${'  '.repeat(depth)}- ${k}:`, ...sub.map((s) => (s.trimStart().startsWith('-') ? `  ${s}` : `${'  '.repeat(depth + 1)}- ${s}`)));
  }
  if (v.note) out.push(`${'  '.repeat(depth)}- note: ${v.note.replace(/\n+/g, ' ')}`);
  return out;
}

export function GET({ params }) {
  const e = getEntity(params.id);
  const values = currentValues(e.id);
  const sources = getSources();
  const md = [];
  md.push(`# ${e.name}`, '');
  md.push(`${KIND_LABEL[e.kind]}${e.region ? ` in ${e.region}` : ''}.${e.iso3 ? ` ISO codes ${e.iso2} / ${e.iso3}.` : ''} Source page: ${pageUrl(e)} · JSON: ${SITE}/v1/entities/${e.id}.json`, '');
  md.push('From the Diplomatica Factbook. Every figure lists the year it describes and its source. Cite the page URL with the field anchor, for example ' + pageUrl(e, 'people.population') + '.', '');
  const answers = quickAnswers(e);
  if (answers.length) {
    md.push('## In brief', '');
    for (const a of answers) md.push(`- **${a.q}** ${a.a}`);
    md.push('');
  }
  for (const c of CATEGORIES) {
    const rows = [...values.values()].map((o) => ({ o, f: getField(o.field_key) })).filter((r) => r.f?.category === c.id)
      .sort((a, b) => (a.f.order ?? 1e6) - (b.f.order ?? 1e6));
    if (!rows.length) continue;
    md.push(`## ${c.title}`, '');
    for (const { o, f } of rows) {
      const v = typeof o.value === 'object' && o.value ? plainValue(o.value) : formatNum(o, f);
      const ls = lines(v);
      const src = sources.get(o.source_id);
      const meta = [o.period && `period ${o.period}`, src && `source: ${src.publisher}`].filter(Boolean).join('; ');
      md.push(`### ${f.label}`, '');
      // Paragraphs are separated by blank lines; list items stay together.
      md.push(...(ls.length ? ls.flatMap((l, i) => (i && !l.startsWith('-') && !ls[i - 1].startsWith('-') ? ['', l] : [l])) : ['(no value)']));
      if (o.note) md.push(`- note: ${o.note}`);
      md.push(`- _${meta}${meta ? '; ' : ''}key \`${f.key}\`; ${pageUrl(e, f.key)}_`, '');
    }
  }
  return new Response(md.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
