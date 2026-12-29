// Each country as Markdown, for AI agents and LLM tools that prefer text to HTML.
// Same structure as the HTML page: summary, latest figures, questions and answers, rankings, every
// field by category (lists as lists, prose as paragraphs), then numbered sources.
import { headingName } from '../../i18n/names.js';
import { getEntities, getEntity, getField, getSources, currentValues, formatNum, pageUrl, references, nameIn, CATEGORIES, KIND_LABEL, SITE, getMedia, getLicenses } from '../../lib/data.js';
import { quickAnswers, TOPICS } from '../../lib/answers.js';
import { rankingsFor, rankingSummary, nearby } from '../../lib/related.js';
import { valueBlocks } from '../../lib/display.js';
import { changesOf, changeValues, licenseShort } from '../../lib/changes.js';
import { shortSource } from '../../lib/country-page.js';
import { placeAnalysisView, analysisMarkdown } from '../../i18n/analysis.js';
import { ANALYSIS_DATE } from '../../lib/analysis.js';
import { qualityStrings, hasNameNote } from '../../i18n/quality.js';

export function getStaticPaths() {
  return getEntities().map((e) => ({ params: { id: e.id } }));
}

const FACTBOOK = 'cia-factbook-final';
const md = (html) => String(html ?? '')
  .replace(/<br\s*\/?>/g, ' ')
  .replace(/<\/?strong>/g, '**').replace(/<\/?em>/g, '_')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\*\*\s*\*\*/g, '').replace(/\s+/g, ' ').trim();

// Display blocks to Markdown lines, indented for nesting.
function blockLines(blocks, depth = 0) {
  const pad = '  '.repeat(depth);
  const out = [];
  for (const b of blocks) {
    if (b.type === 'p') out.push(depth ? `${pad}${md(b.html)}` : md(b.html), ...(depth ? [] : ['']));
    else if (b.type === 'ul') out.push(...b.items.map((i) => `${pad}- ${md(i)}`), ...(depth ? [] : ['']));
    else if (b.type === 'ol') out.push(...b.items.map((i, n) => `${pad}${n + 1}. ${md(i)}`), ...(depth ? [] : ['']));
    else if (b.type === 'shares') out.push(...b.items.map((i) => `${pad}- ${md(i.label)}: ${i.shown}${i.extra ? ` ${md(i.extra)}` : ''}`), ...(depth ? [] : ['']));
    else if (b.type === 'dl') {
      for (const it of b.items) {
        const sub = blockLines(it.blocks, depth + 1).filter((l) => l.trim());
        if (sub.length === 1 && !/^\s*(-|\d+\.)\s/.test(sub[0])) out.push(`${pad}- ${it.label}: ${sub[0].trim()}`);
        else out.push(`${pad}- ${it.label}:`, ...sub.map((l) => (/^\s*(-|\d+\.)\s/.test(l) ? `  ${l}` : `${pad}  - ${l.trim()}`)));
      }
      if (!depth) out.push('');
    } else if (b.type === 'note') out.push(depth ? `${pad}- ${md(b.html)}` : `> ${md(b.html)}`, ...(depth ? [] : ['']));
  }
  return out;
}

export function GET({ params }) {
  const e = getEntity(params.id);
  const values = currentValues(e.id);
  const sources = getSources();
  const rows = CATEGORIES.flatMap((c) => [...values.values()].map((o) => ({ o, f: getField(o.field_key) })).filter((r) => r.f?.category === c.id)
    .sort((a, b) => (a.f.order ?? 1e6) - (b.f.order ?? 1e6)));
  const { refs, of: refOf } = references(rows.map((r) => r.o));
  const out = [];
  out.push(`# ${headingName(e)}`, '');
  out.push(`${KIND_LABEL[e.kind]}${e.region ? ` in ${e.region}` : ''}.${e.iso3 ? ` ISO codes ${e.iso2} / ${e.iso3}.` : ''} Source page: ${pageUrl(e)} · JSON: ${SITE}/v1/entities/${e.id}.json`, '');
  const analysis = placeAnalysisView('countries', e.id);
  const updated = [...rows.map((r) => r.o.retrieved_at), analysis && ANALYSIS_DATE].filter(Boolean).sort().at(-1);
  if (updated) out.push(`Last updated: ${updated}.`, '');
  out.push(`From the Diplomatica Factbook. Every figure lists the period it describes and a numbered source (see "Sources" at the end). Cite the page URL with the field anchor, for example ${pageUrl(e, 'people.population')}.`, '');
  const Q = qualityStrings('en');
  const plain = (html) => md(html.replace(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g, (_, h, t) => `${t}: ${h.startsWith('/') ? SITE + h : h}`));
  if (hasNameNote(e)) out.push(plain(Q.nameNote('/methodology/#names')), '');
  const legacy = rows.filter(({ o }) => o.source_id === FACTBOOK).length;
  if (legacy) out.push(plain(Q.legacyNote(legacy, '/methodology/#current')), '');

  out.push(...analysisMarkdown(analysis, SITE));

  const fresh = rows.filter(({ o }) => o.source_id !== FACTBOOK && o.source_id !== 'diplomatica-derived' && o.value_num != null);
  if (fresh.length) {
    out.push('## Latest official figures', '', '| Indicator | Value | Period | Source |', '| --- | --- | --- | --- |');
    for (const { o, f } of fresh) out.push(`| ${f.label} | ${formatNum(o, f)} | ${o.period ?? ''} | ${sources.get(o.source_id)?.short_name ?? sources.get(o.source_id)?.publisher} [${refOf(o).n}] |`);
    out.push('');
  }

  // Recent changes: figures that a newer or revised figure replaced (both sides cited).
  const changes = changesOf(e.id).slice(0, 12);
  if (changes.length) {
    out.push('## What changed recently?', '', '| Date | Indicator | Before | Now |', '| --- | --- | --- | --- |');
    const meta = (r, lic) => [r.period, shortSource(r), lic && licenseShort(r.license_id)].filter(Boolean).join(', ');
    for (const c of changes) {
      const v = changeValues(c);
      for (const k of ['prev', 'next']) v[k] = v[k].replace(/\|/g, '/');
      out.push(`| ${c.date} | ${getField(c.field_key).label} | ${v.prev} (${meta(c.prev)}) | ${v.next} (${meta(c.next, true)}) |`.replace(/\n/g, ' '));
    }
    out.push('', `Full change log: ${SITE}/v1/entities/${e.id}.json ("changes"). Freshness of every source: ${SITE}/freshness/`, '');
  }

  // Questions as headings with a direct answer under each, as on the HTML page.
  const answers = quickAnswers(e, getEntities());
  if (answers.length) {
    out.push(`## ${nameIn(e).charAt(0).toUpperCase() + nameIn(e).slice(1)}: questions and answers`, '');
    for (const t of TOPICS) {
      const items = answers.filter((a) => a.topic === t.id);
      if (!items.length) continue;
      for (const a of items) {
        const ref = a.obs && refOf(a.obs);
        out.push(`### ${a.q}`, '', `${a.a}${ref ? ` [${ref.n}]` : ''}`, '');
      }
    }
  }
  const ranks = rankingsFor(e);
  if (ranks.length) {
    out.push(`## How ${nameIn(e)} ranks among countries`, '', rankingSummary(e, ranks), '', '| Ranking | Value | Rank | Period |', '| --- | --- | --- | --- |');
    for (const { f, r, obs, text } of ranks) out.push(`| [${f.label}](${SITE}/rank/${f.key}/) | ${text} | ${r.rank} of ${r.of} | ${obs.period ?? ''} |`);
    out.push('');
  }
  for (const c of CATEGORIES) {
    const cr = rows.filter((r) => r.f.category === c.id);
    if (!cr.length) continue;
    out.push(`## ${c.title}`, '');
    for (const { o, f } of cr) {
      const blocks = typeof o.value === 'object' && o.value ? valueBlocks(f.key, o.value) : [{ type: 'p', html: formatNum(o, f) || String(o.value ?? '') }];
      const src = sources.get(o.source_id);
      const meta = [o.period && `period ${o.period}`, o.method && o.method !== 'reported' && o.method !== 'factbook_final' && o.method, src && `source [${refOf(o).n}] ${o.source_id === FACTBOOK ? 'CIA World Factbook, final edition' : src.short_name ?? src.publisher}`].filter(Boolean).join('; ');
      out.push(`### ${f.label}`, '');
      out.push(...blockLines(blocks));
      if (o.note) out.push(`> ${o.note}`, '');
      out.push(`_${meta}${meta ? '; ' : ''}key \`${f.key}\`; ${pageUrl(e, f.key)}_`, '');
    }
  }
  const { borders, near } = nearby(e);
  if (borders.length || near.length) {
    out.push('## Related places', '');
    if (borders.length) out.push(`Bordering: ${borders.map((x) => `[${x.name}](${SITE}/country/${x.id}.md)`).join(', ')}`, '');
    if (near.length) out.push(`Nearby: ${near.map((x) => `[${x.name}](${SITE}/country/${x.id}.md)`).join(', ')}`, '');
  }
  const media = getMedia(e.id);
  const imgs = ['photo', 'locator_map', 'flag'].filter((k) => media[k]).map((k) => media[k]);
  if (imgs.length) {
    out.push('## Images', '');
    for (const m of imgs) {
      const lic = m.license_name ?? getLicenses().get(m.license_id)?.name;
      out.push(`- ![${m.alt}](${SITE}${m.path}) ${m.kind === 'photo' ? `${m.caption}. ` : ''}Credit: ${m.creator}${m.based_on ? `, from ${m.based_on}` : ''}. License: ${lic}. Source: ${m.source_url}`);
    }
    out.push('');
  }
  out.push('## Sources', '');
  for (const r of refs) {
    out.push(`${r.n}. ${r.source?.publisher ?? r.id}. ${r.title}.${r.url ? ` ${r.url}` : ''}${r.as_of ? ` Released ${r.as_of}.` : ''}${r.retrieved_at ? ` Checked ${r.retrieved_at}.` : ''}${r.license ? ` License: ${r.license.name}.` : ''}`);
  }
  out.push('');
  return new Response(out.join('\n').replace(/\n{3,}/g, '\n\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
