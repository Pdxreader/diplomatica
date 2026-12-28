// RSS 2.0 and JSON Feed 1.1 for travel advisory alerts, in any language. Pure module (no
// Node imports): the static world feeds (/travel-advisories/alerts/feed.xml|json and the
// translated copies) and the alert feed function (/v1/advisories/alerts/{id|all}.xml|json,
// src/api/advisory-alerts.js) both render through it, so they read the same.
//
// `alerts` are rows of /v1/advisories/alerts.json (see alertsOf in advisory-scale.js);
// `names` maps a place id to its name in each language.
import { alertStrings, describeAlert, hreflangOf, intlOf } from '../i18n/advisory-alerts.js';
import { advisoryStrings } from '../i18n/advisories.js';

const SITE = 'https://diplomatica.io';
export const ALERT_FEED_LIMIT = 50;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Alerts carry a day, not a time: publish them at noon UTC.
const at = (d) => new Date(`${d}T12:00:00Z`);
const L = (lang, p) => (lang === 'en' ? p : `/${lang}${p}`);
export const nameOf = (names, id, lang) => names?.[id]?.[lang] ?? names?.[id]?.en ?? id;

export function renderAlertFeed({ format = 'rss', lang = 'en', alerts, names, place = null, issuers = ['us', 'uk', 'ca', 'jp', 'nl', 'nz', 'fr', 'tw'], self, limit = ALERT_FEED_LIMIT }) {
  const S = alertStrings(lang), A = advisoryStrings(lang);
  const govs = new Intl.ListFormat(intlOf(lang), { type: 'conjunction' }).format(issuers.map((i) => A.govs[i] ?? i));
  const placeName = place ? nameOf(names, place, lang) : null;
  const title = place ? S.feedTitlePlace(placeName) : S.feedTitle;
  const desc = place ? S.feedDescPlace(placeName, govs) : S.feedDesc(govs);
  const home = `${SITE}${L(lang, '/travel-advisories/alerts/')}${place ? `#${place}` : ''}`;
  const items = alerts.slice(0, limit).map((a) => ({ a, d: describeAlert(lang, a, nameOf(names, a.entity_id, lang)) }));
  const page = (a) => `${SITE}${L(lang, '/travel-advisories/alerts/')}#${a.id}`;
  if (format === 'json') {
    return {
      type: 'application/feed+json; charset=utf-8',
      body: JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1', title, home_page_url: home, feed_url: self, description: desc, language: hreflangOf(lang),
        icon: `${SITE}/icon-512.png`, favicon: `${SITE}/favicon.svg`, authors: [{ name: 'Diplomatica', url: `${SITE}/` }],
        items: items.map(({ a, d }) => ({
          id: `diplomatica-advisory-${a.id}`, url: a.url ?? page(a), external_url: page(a), title: d.title,
          content_text: d.lines.join('\n'), date_published: at(a.date).toISOString(), tags: [d.kind, d.gov],
          _diplomatica: { kind: a.kind, issuer: a.issuer, entity: a.entity_id, date: a.date, issued_at: a.issued_at, before: a.before, after: a.after, source: a.source_id, license: a.license_id, api: `${SITE}/v1/advisories/alerts.json` },
        })),
      }, null, 1),
    };
  }
  const body = items.map(({ a, d }) => `    <item>
      <title>${esc(d.title)}</title>
      <link>${esc(a.url ?? page(a))}</link>
      <guid isPermaLink="false">diplomatica-advisory-${esc(a.id)}</guid>
      <pubDate>${at(a.date).toUTCString()}</pubDate>
      <category>${esc(d.kind)}</category>
      <description>${esc(`<p>${d.lines.map(esc).join('<br>')}</p><p><a href="${esc(a.url ?? page(a))}">${esc(S.readFull)}</a> · <a href="${esc(page(a))}">Diplomatica</a></p>`)}</description>
    </item>`).join('\n');
  return {
    type: 'application/rss+xml; charset=utf-8',
    body: `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(title)}</title>
    <link>${esc(home)}</link>
    <atom:link href="${esc(self)}" rel="self" type="application/rss+xml"/>
    <description>${esc(desc)}</description>
    <language>${hreflangOf(lang)}</language>
    <copyright>Diplomatica, CC BY 4.0; government advice under each government's own licence</copyright>
    <image><url>${SITE}/icon-512.png</url><title>${esc(title)}</title><link>${esc(home)}</link></image>
    ${items.length ? `<lastBuildDate>${at(items[0].a.date).toUTCString()}</lastBuildDate>` : ''}
    <ttl>360</ttl>
${body}
  </channel>
</rss>
`,
  };
}
