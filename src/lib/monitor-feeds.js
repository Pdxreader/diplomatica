// RSS 2.0 and JSON Feed 1.1 versions of the World Monitor (one per language) and the
// Security Monitor (English). Each item is one event: its title, a summary, every change
// behind it with both values, periods, sources and licenses, and a link to the fact.
import { SITE } from './data.js';
import { sectionEvents, MONITOR_PATH, SECURITY_MONITOR_PATH } from './monitor.js';
import { monitorStrings, SECURITY_MONITOR, describeEvent } from '../i18n/monitor.js';
import { localeOf, langPath } from '../i18n/locales.js';

export const FEED_LIMIT = 50;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Events carry a day, not a time: publish them at noon UTC.
const at = (d) => new Date(`${d}T12:00:00Z`);

function setup(lang, section) {
  const security = section === 'security';
  const M = monitorStrings(lang);
  const SM = security ? { ...M, ...SECURITY_MONITOR } : M;
  const page = security ? SECURITY_MONITOR_PATH : langPath(lang, MONITOR_PATH);
  const items = sectionEvents(section).slice(0, FEED_LIMIT).map((ev) => ({ ev, d: describeEvent(lang, ev) }));
  return { M, SM, page, items };
}

// Plain-text detail lines: "Israel, Current leaders: A (Dec 2026, Wikidata, CC0) → B (...)".
const lines = (M, d) => d.rows.map((r) => `${r.place}, ${r.label}: ${r.before.text} (${r.before.note}) → ${r.now.text} (${r.now.note})`);

export function rssFeed(lang, section = 'main') {
  const { M, SM, page, items } = setup(lang, section);
  const self = `${SITE}${page}feed.xml`;
  const body = items.map(({ ev, d }) => {
    const html = `<p>${esc(d.summary)}</p>${d.rows.length ? `<ul>${lines(M, d).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}<p><a href="${SITE}${page}#${ev.id}">${esc(SM.title)}</a></p>`;
    return `    <item>
      <title>${esc(d.title)}</title>
      <link>${esc(SITE + d.href)}</link>
      <guid isPermaLink="false">diplomatica-monitor-${ev.id}</guid>
      <pubDate>${at(ev.date).toUTCString()}</pubDate>
      <category>${esc(M.types[ev.type])}</category>
      <description>${esc(html)}</description>
    </item>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(SM.feedTitle)}</title>
    <link>${SITE}${page}</link>
    <atom:link href="${self}" rel="self" type="application/rss+xml"/>
    <description>${esc(SM.feedDesc)}</description>
    <language>${localeOf(lang).hreflang}</language>
    <copyright>Diplomatica, CC BY 4.0; each value keeps its own source license</copyright>
    <image><url>${SITE}/icon-512.png</url><title>${esc(SM.feedTitle)}</title><link>${SITE}${page}</link></image>
    ${items.length ? `<lastBuildDate>${at(items[0].ev.date).toUTCString()}</lastBuildDate>` : ''}
    <ttl>360</ttl>
${body}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}

export function jsonFeed(lang, section = 'main') {
  const { M, SM, page, items } = setup(lang, section);
  const feed = {
    version: 'https://jsonfeed.org/version/1.1',
    title: SM.feedTitle,
    home_page_url: `${SITE}${page}`,
    feed_url: `${SITE}${page}feed.json`,
    description: SM.feedDesc,
    language: localeOf(lang).hreflang,
    icon: `${SITE}/icon-512.png`,
    favicon: `${SITE}/favicon.svg`,
    authors: [{ name: 'Diplomatica', url: `${SITE}/` }],
    items: items.map(({ ev, d }) => ({
      id: `diplomatica-monitor-${ev.id}`,
      url: `${SITE}${d.href}`,
      external_url: `${SITE}${page}#${ev.id}`,
      title: d.title,
      content_text: [d.summary, ...lines(M, d)].join('\n'),
      date_published: at(ev.date).toISOString(),
      tags: [M.types[ev.type]],
      // Structured detail; the full record with both sides of every change is in /v1/monitor.json.
      _diplomatica: {
        type: ev.type, section: ev.section, date: ev.date, entity: ev.entity_id, places: ev.places.length, changes: ev.count,
        source: ev.source_id, licenses: ev.licenses, api: `${SITE}/v1/monitor.json`,
      },
    })),
  };
  return new Response(JSON.stringify(feed, null, 1), { headers: { 'Content-Type': 'application/feed+json; charset=utf-8' } });
}
