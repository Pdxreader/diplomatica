// Everything a country vs country page shows, in one language: names, headline
// answers, table rows with formatted values and flags, and the sources used. Shared
// by the page (Pair.astro), its Markdown copy and the tests.
import { getField, getSources, getLicenses, nameIn, formatNum } from '../../lib/data.js';
import { pairRows, pairHeadlines, pairGdp, pairsWith } from '../../lib/versus.js';
import { showPeriod, FACTBOOK } from '../../lib/country-page.js';
import { versusStrings } from '../../i18n/versus.js';
import { strings } from '../../i18n/strings/index.js';
import { placeName, capitalName } from '../../i18n/names.js';
import { value as fmtValue, num, usd, period as fmtPeriod } from '../../i18n/format.js';
import { stamp, fieldLabel, translatedRankKeys } from '../../i18n/country.js';
import { localeOf, langPath } from '../../i18n/locales.js';

const publisherOf = (obs) => {
  const src = getSources().get(obs.source_id);
  if (!src || src.id === FACTBOOK) return null;
  return src.publisher.length > 40 ? src.short_name ?? src.publisher : src.publisher;
};

// "(2025, World Bank)" in English, the same shape as the translated stamp.
const enStamp = (obs) => {
  const parts = [showPeriod(obs.period), publisherOf(obs)].filter(Boolean);
  return parts.length ? ` (${parts.join(', ')})` : '';
};

const compact = (lang, n) => new Intl.NumberFormat(localeOf(lang).intl, { notation: 'compact', maximumSignificantDigits: 3 }).format(n);

// Short source name for a table cell.
const cellSource = (obs) => {
  const s = getSources().get(obs.source_id);
  return obs.source_id === FACTBOOK ? 'CIA World Factbook, final edition' : s?.short_name ?? s?.publisher ?? obs.source_id;
};

export function pairView(pair, lang = 'en') {
  const V = versusStrings(lang);
  const en = lang === 'en';
  const S = en ? null : strings(lang);
  const { a, b } = pair;
  // Names: as a title ("United States") and inside a sentence ("the United States").
  const title = (e) => (en ? e.name : placeName(e, lang));
  const inline = (e) => (en ? nameIn(e) : placeName(e, lang));
  const A = title(a), B = title(b);
  const valueText = (key, obs, e) => {
    if (key === 'government.capital') return en ? e.capital ?? '' : capitalName(e, lang) ?? '';
    return en ? formatNum(obs, getField(key)) : fmtValue(lang, obs, getField(key));
  };
  const withStamp = (key, obs, e) => `${valueText(key, obs, e)}${en ? enStamp(obs) : stamp(lang, obs)}`;
  const rankKeys = en ? null : translatedRankKeys(lang);

  const label = (key) => {
    if (key === 'government.capital') return en ? 'Capital' : S.keyFacts.Capital;
    return en ? getField(key).label : fieldLabel(lang, key);
  };
  const rows = pairRows(pair).filter((r) => label(r.key)).map((r) => ({
    ...r,
    label: label(r.key),
    href: r.key === 'government.capital' ? null : en ? `/rank/${r.key}/` : rankKeys.has(r.key) ? langPath(lang, `/rank/${r.key}/`) : `/rank/${r.key}/`,
    cells: [[r.a, a], [r.b, b]].map(([obs, e]) => (obs ? {
      text: valueText(r.key, obs, e),
      period: obs.period ? (en ? showPeriod(obs.period) : stamp(lang, obs, { who: false }).replace(/^\s*\(|\)$/g, '')) : null,
      source: cellSource(obs),
    } : null)),
  }));

  const headlines = pairHeadlines(pair).map((h) => {
    const [L, O] = h.lead === 'a' ? [a, b] : [b, a];
    const [oL, oO] = h.lead === 'a' ? [h.a, h.b] : [h.b, h.a];
    const extra = [];
    if (h.tie || (h.ratio && h.ratio < 1.05)) extra.push(V.close);
    else if (h.ratio && h.id !== 'life') extra.push(V.times(num(lang, h.ratio, h.ratio >= 10 ? 0 : 1), h.id));
    if (h.diffYears) extra.push(V.diffYears);
    return {
      id: h.id, key: h.key,
      q: V.q[h.id](inline(a), inline(b)),
      a: [V.a[h.id](inline(L), withStamp(h.key, oL, L), inline(O), withStamp(h.key, oO, O), h.ppp), ...extra].join(['zh', 'ja'].includes(lang) ? '' : ' '),
      obs: [h.a, h.b],
    };
  });

  // GDP by year and source, same year and same publisher in every row.
  const gdpObs = pairGdp(pair).filter((r) => label(r.key));
  const wbDates = [...new Set(gdpObs.flatMap((r) => [r.a, r.b]).filter((o) => o.source_id === 'wb-wdi').map((o) => o.as_of))];
  const gdp = gdpObs.length < 2 ? null : {
    h: V.gdp.h(inline(a), inline(b)),
    note: [V.gdp.same, wbDates.length === 1 && wbDates[0] ? V.gdp.released(en ? showPeriod(wbDates[0]) : fmtPeriod(lang, wbDates[0])) : null, V.gdp.revised].filter(Boolean).join(['zh', 'ja'].includes(lang) ? '' : ' '),
    rows: gdpObs.map((r) => ({ ...r, label: label(r.key), year: en ? showPeriod(r.period) : fmtPeriod(lang, r.period), cells: [valueText(r.key, r.a, a), valueText(r.key, r.b, b)], source: cellSource(r.a) })),
  };

  // Short figures for the meta description: population and GDP.
  const short = (id) => {
    const h = pairHeadlines(pair).find((x) => x.id === id);
    if (!h) return null;
    const f = id === 'economy' ? (n) => usd(lang, n) : (n) => compact(lang, n);
    return V.vs(f(h.a.value_num), f(h.b.value_num));
  };

  const shown = [...rows, ...(gdp?.rows ?? [])].flatMap((r) => [r.a, r.b]).filter(Boolean);
  const sourceIds = [...new Set(shown.map((o) => o.source_id))];
  const licenseIds = (sid) => [...new Set(shown.filter((o) => o.source_id === sid).map((o) => o.license_id))];
  const sources = sourceIds.map((id) => {
    const s = getSources().get(id);
    return { id, name: id === FACTBOOK ? 'CIA World Factbook, final edition' : s ? `${s.publisher}, ${s.dataset}` : id, url: s?.url, licenses: licenseIds(id).map((l) => getLicenses().get(l)).filter(Boolean) };
  }).sort((x, y) => x.name.localeCompare(y.name));
  const modified = shown.map((o) => o.retrieved_at).filter(Boolean).sort().at(-1);
  const related = (e) => pairsWith(e.id).filter((p) => p.slug !== pair.slug);

  return { V, A, B, a, b, rows, headlines, gdp, short, sources, sourceIds, modified, related, shared: rows.filter((r) => r.both).length, title, inline };
}
