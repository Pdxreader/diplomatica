// Turns a dead CIA World Factbook link into the matching Diplomatica page.
//
// The CIA took The World Factbook offline on 4 February 2026, so millions of citations
// to cia.gov now break. This resolver reads any of the Factbook's old URL shapes and
// returns the page that carries the same country, field or ranking today, plus an
// Internet Archive link to the old page.
//
// It runs in three places with the same code: the browser (the link fixer page), the
// Cloudflare Pages Functions (/v1/cia-link and the cia.gov path redirects) and the MCP
// server. So it imports nothing; the lookup tables come in as `M`, the JSON built by
// src/lib/cia-link-map.js and served at /v1/cia-factbook-links.json.
//
// URL shapes it knows (host www.cia.gov, cia.gov or the older www.odci.gov):
//   2021-2026  /the-world-factbook/countries/{slug}/ (and /oceans/{slug}/), /field/{slug}/,
//              /field/{slug}/country-comparison/, /references/..., /about/archives/{year}/...
//   to 2020    /library/publications/the-world-factbook/geos/{gec}.html, fields/{n}.html#{GEC},
//              rankorder/{n}rank.html, docs/notesanddefs.html, appendix/..., wfbExt/region_*.html
//              (also under /library/publications/resources/the-world-factbook/)
//   1990s-2000s /cia/publications/factbook/geos/{gec}.html on www.odci.gov or www.cia.gov
// An Internet Archive link (web.archive.org/web/{date}/{cia url}) is unwrapped first.

export const CIA_HOSTS = /^(www\.)?(cia\.gov|odci\.gov)$/;
const LEGACY_PREFIXES = ['/library/publications/resources/the-world-factbook/', '/library/publications/the-world-factbook/', '/cia/publications/factbook/'];
const STOP = new Set(['the', 'of', 'and', 'da', 'islas']);
const tokens = (s) => String(s).toLowerCase().split(/[^a-z0-9]+/).filter((t) => t && !STOP.has(t));

// Paths of Diplomatica pages that have translated versions (see src/i18n/locales.js).
const TRANSLATED = [/^\/$/, /^\/countries\/$/, /^\/country\/[a-z0-9-]+\/$/, /^\/rank\/$/, /^\/country-codes\/$/, /^\/how-to-cite-cia-world-factbook\/$/];

// Pages for parts of the Factbook that were not one country or field.
const PAGES = {
  home: '/', countries: '/countries/', fields: '/fields/', rankings: '/rank/', codes: '/country-codes/',
  about: '/cia-world-factbook/', cite: '/how-to-cite-cia-world-factbook/',
};

// A path or hash with its %xx codes decoded, or as it is when they are broken ("%E0%A4%A").
const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

// Read whatever the person pasted: with or without https://, inside an Archive link,
// with stray quotes, angle brackets or a trailing full stop from a citation.
export function parseCiaUrl(input) {
  let s = String(input ?? '').trim().replace(/^[<"'(\[]+|[>"')\].,;]+$/g, '');
  if (!s) return null;
  // web.archive.org/web/20200101000000/https://www.cia.gov/... (also with id_ or *).
  const wb = s.match(/^(?:https?:\/\/)?(?:web\.)?archive\.org\/web\/([0-9*]+)[a-z_]*\/(.+)$/i);
  let archived = null;
  if (wb) { archived = /^\d{4}/.test(wb[1]) ? wb[1].slice(0, 4) : null; s = wb[2]; }
  if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s.replace(/^\/+/, '')}`;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (!CIA_HOSTS.test(u.hostname.toLowerCase())) return { url: u, cia: false, archived };
  const path = decode(u.pathname).toLowerCase().replace(/\/index\.html?$/, '/').replace(/\/{2,}/g, '/');
  return { url: u, cia: true, archived, path, hash: decode(u.hash.slice(1)), query: u.searchParams };
}

// A place from a CIA country slug ("korea-south", "congo-democratic-republic-of-the",
// "bahamas-the", "turkey-turkiye") or from a Diplomatica id.
export function placeFromSlug(slug, M) {
  const s = String(slug ?? '').toLowerCase().replace(/\.html?$/, '');
  if (!s) return null;
  if (M.places[s]) return s;
  if (M.aliases[s]) return M.aliases[s];
  // The place whose name words are all in the slug, preferring the longest such name, so
  // "korea-south" finds South Korea and "british-virgin-islands" isn't the US Virgin Islands.
  const want = new Set(tokens(s));
  let best = null, size = 0, tie = false;
  for (const id of Object.keys(M.places)) {
    const t = tokens(id);
    if (!t.length || !t.every((x) => want.has(x))) continue;
    if (t.length > size) { best = id; size = t.length; tie = false; } else if (t.length === size) tie = true;
  }
  return best && !tie && size >= Math.ceil(want.size / 2) ? best : null;
}

const placeFromGec = (gec, M) => M.gec[String(gec ?? '').toLowerCase()] ?? null;
const fieldFromSlug = (slug, M) => M.field_slugs[String(slug ?? '').toLowerCase()] ?? null;
const fieldFromNumber = (n, M) => M.field_numbers[String(Number(n))] ?? null;

// Where a field or a country's field lives on Diplomatica.
function fieldInfo(key, M) {
  const f = M.fields[key];
  return f ? { label: f[0], fieldPage: f[1].includes('f'), rankPage: f[1].includes('r'), translatedRank: f[1].includes('t'), security: f[1].includes('s'), anchor: f[2] ?? key } : null;
}
const countryPath = (id, key, M) => {
  if (!key) return `/country/${id}/`;
  const f = fieldInfo(key, M);
  return `/country/${id}/${f?.security ? 'security/' : ''}#${f?.anchor ?? key}`;
};
const fieldPath = (key, M, { ranking = false } = {}) => {
  const f = fieldInfo(key, M);
  if (!f) return PAGES.fields;
  if (ranking && f.rankPage) return `/rank/${key}/`;
  if (f.fieldPage) return `/field/${key}/`;
  return f.rankPage ? `/rank/${key}/` : PAGES.fields;
};

// The Archive copy of the old page, close to when it was last live.
export function archiveUrl(p) {
  if (!p?.url) return null;
  const clean = `${p.url.origin}${p.url.pathname}${p.url.search}${p.url.hash}`;
  const year = p.archived ?? (p.path?.startsWith('/the-world-factbook/') ? '2026' : '2020');
  return `https://web.archive.org/web/${year}/${clean}`;
}

// The result for one link. `match` is exact (same country, field or ranking),
// close (the right country or topic but not the exact view), or none.
export function resolveCiaLink(input, M, { lang = 'en' } = {}) {
  const p = parseCiaUrl(input);
  if (!p) return { input, ok: false, match: 'none', reason: 'not-a-url' };
  if (!p.cia) return { input, ok: false, match: 'none', reason: 'not-cia', original: p.url.href };
  const out = resolvePath(p, M);
  const edition = out.edition ?? (p.path.startsWith('/the-world-factbook/') ? 'final' : 'earlier');
  const path = out.path;
  const local = lang !== 'en' && TRANSLATED.some((r) => r.test(path.replace(/#.*$/, '')))
    || (lang !== 'en' && /^\/rank\/[^/]+\/$/.test(path) && fieldInfo(out.field, M)?.translatedRank);
  return {
    input, ok: true, match: out.match, kind: out.kind,
    place: out.place ?? null, field: out.field ?? null, edition,
    path: local ? `/${lang}${path}` : path,
    original: `${p.url.origin}${p.url.pathname}${p.url.search}${p.url.hash}`,
    archive: archiveUrl(p),
    ...(out.oldField ? { old_field: out.oldField } : {}),
  };
}

function resolvePath(p, M) {
  let path = p.path;
  const hash = p.hash.toLowerCase();
  // Archived editions on the 2021-2026 site: /the-world-factbook/about/archives/2023/countries/france/
  const arch = path.match(/^\/the-world-factbook\/about\/archives\/(\d{4})\/(.*)$/);
  if (arch) {
    const r = resolveNew(arch[2], hash, M);
    return { ...r, edition: arch[1], match: r.match === 'exact' && r.kind === 'home' ? 'close' : r.match };
  }
  if (/^\/the-world-factbook\/about\/archives\/?/.test(path)) return { match: 'close', kind: 'page', path: PAGES.about };
  if (path.startsWith('/the-world-factbook/') || path === '/the-world-factbook') return resolveNew(path.replace(/^\/the-world-factbook\/?/, ''), hash, M);
  // Downloadable past editions: /library/publications/download/download-2015/...
  const dl = path.match(/^\/library\/publications\/download\/download-(\d{4})/);
  if (dl) return { match: 'close', kind: 'page', path: PAGES.about, edition: dl[1] };
  const pre = LEGACY_PREFIXES.find((x) => path.startsWith(x) || `${path}/` === x);
  if (pre) return resolveLegacy(path.slice(pre.length), hash, p.query, M);
  return fallback(path, M);
}

// 2021-2026 site. `rest` has no leading slash.
function resolveNew(rest, hash, M) {
  const seg = rest.split('/').filter(Boolean);
  const [a, b, c] = seg;
  if (!a) return { match: 'exact', kind: 'home', path: PAGES.home };
  if ((a === 'countries' || a === 'oceans') && !b) return { match: 'exact', kind: 'page', path: PAGES.countries };
  if (a === 'countries' || a === 'oceans') {
    const id = placeFromSlug(b, M);
    if (!id) return { match: 'none', kind: 'unknown-place', path: PAGES.countries };
    const sec = M.sections[hash];
    if (sec) {
      const security = M.security_sections.includes(sec);
      return { match: 'exact', kind: 'country', place: id, path: `/country/${id}/${security ? 'security/' : ''}#${sec}` };
    }
    // Sub-pages (summaries, flag, map, travel-facts, images) all belong to the country page.
    return { match: c ? 'close' : 'exact', kind: 'country', place: id, path: countryPath(id, null, M) };
  }
  if (a === 'field' && !b) return { match: 'exact', kind: 'page', path: PAGES.fields };
  if (a === 'field') {
    const key = fieldFromSlug(b, M);
    if (!key) return { match: 'close', kind: 'unknown-field', path: PAGES.fields, oldField: b };
    const ranking = c === 'country-comparison';
    // A field listing opened at one country: /field/population/#france is not used by the
    // CIA site, but a hash with a place slug is cheap to honour.
    const id = hash && placeFromSlug(hash, M);
    if (id && !ranking) return { match: 'exact', kind: 'country-field', place: id, field: key, path: countryPath(id, key, M) };
    const path = fieldPath(key, M, { ranking });
    const f = fieldInfo(key, M);
    return { match: ranking && !f?.rankPage ? 'close' : 'exact', kind: ranking ? 'ranking' : 'field', field: key, path };
  }
  if (a === 'references') {
    if (/definitions|notes/.test(b ?? '')) return { match: 'exact', kind: 'page', path: PAGES.fields };
    if (/comparison/.test(b ?? '')) return { match: 'exact', kind: 'page', path: PAGES.rankings };
    if (/code/.test(b ?? '')) return { match: 'exact', kind: 'page', path: PAGES.codes };
    return { match: 'close', kind: 'page', path: PAGES.about };
  }
  if (a === 'maps' || a === 'flags' || a === 'regions') return { match: 'close', kind: 'page', path: PAGES.countries };
  return fallback(rest, M);
}

// Site before 2021. `rest` has no leading slash, e.g. "geos/fr.html".
function resolveLegacy(rest, hash, query, M) {
  const seg = rest.split('/').filter(Boolean);
  const file = seg[seg.length - 1] ?? '';
  if (!seg.length || /^index\.s?html?$/.test(file) && seg.length === 1) return { match: 'exact', kind: 'home', path: PAGES.home };
  if (seg[0] === 'geos') {
    // geos/fr.html, geos/countrytemplate_fr.html, geos/print_fr.html, geos/print/country/countrypdf_fr.pdf
    const m = file.match(/^(?:countrytemplate_|print_|countrypdf_)?([a-z]{2})\.(?:s?html?|pdf)$/);
    const id = m && placeFromGec(m[1], M);
    if (id) return { match: 'exact', kind: 'country', place: id, path: countryPath(id, null, M) };
    return { match: 'none', kind: 'unknown-place', path: PAGES.countries };
  }
  if (seg[0] === 'fields') {
    // fields/2119.html#fr (one country in a field listing) or fields/335.html
    const n = file.match(/^(\d+)/)?.[1];
    const key = n && fieldFromNumber(n, M);
    const id = /^[a-z]{2}$/.test(hash) ? placeFromGec(hash, M) : null;
    if (key && id) return { match: 'exact', kind: 'country-field', place: id, field: key, path: countryPath(id, key, M) };
    if (key) return { match: 'exact', kind: 'field', field: key, path: fieldPath(key, M) };
    const oldField = n ? M.field_names[n] : undefined;
    if (id) return { match: 'close', kind: 'country', place: id, path: countryPath(id, null, M), ...(oldField ? { oldField } : {}) };
    return { match: oldField ? 'close' : 'none', kind: 'unknown-field', path: PAGES.fields, ...(oldField ? { oldField } : {}) };
  }
  if (seg[0] === 'rankorder') {
    const n = file.match(/^(\d+)rank/)?.[1];
    const key = n && fieldFromNumber(n, M);
    if (key) {
      const f = fieldInfo(key, M);
      return { match: f?.rankPage ? 'exact' : 'close', kind: 'ranking', field: key, path: fieldPath(key, M, { ranking: true }) };
    }
    return { match: n ? 'close' : 'exact', kind: 'page', path: PAGES.rankings, ...(n && M.field_names[n] ? { oldField: M.field_names[n] } : {}) };
  }
  if (seg[0] === 'docs') {
    if (/notesanddefs/.test(file)) {
      const n = query?.get('fieldkey') ?? hash.match(/^\d+$/)?.[0];
      const key = n && fieldFromNumber(n, M);
      return key ? { match: 'exact', kind: 'field', field: key, path: fieldPath(key, M) } : { match: 'exact', kind: 'page', path: PAGES.fields };
    }
    if (/comparison|rankorder/.test(file)) return { match: 'exact', kind: 'page', path: PAGES.rankings };
    if (/flags/.test(file)) return { match: 'close', kind: 'page', path: PAGES.countries };
    return { match: 'close', kind: 'page', path: PAGES.about };
  }
  if (seg[0] === 'appendix') {
    if (/appendix-d|appendix-e|appendix-h/.test(file)) return { match: 'exact', kind: 'page', path: PAGES.codes };
    return { match: 'close', kind: 'page', path: PAGES.about };
  }
  if (seg[0] === 'wfbext' || seg[0] === 'print' || seg[0] === 'graphics') return { match: 'close', kind: 'page', path: PAGES.countries };
  return fallback(rest, M);
}

// Anything else: look for a country slug in the path before giving up.
function fallback(path, M) {
  for (const s of path.split(/[/_.]+/).reverse()) {
    if (s.length < 4) continue;
    const id = placeFromSlug(s, M);
    if (id && id !== 'world') return { match: 'close', kind: 'country', place: id, path: countryPath(id, null, M) };
  }
  return { match: 'none', kind: 'unknown', path: PAGES.about };
}

// The words a citation names the page by: the place, the field, or both.
export function titleOf(r, names = {}, labels = {}, M) {
  const place = r.place ? names[r.place] ?? M?.places[r.place] ?? r.place : null;
  const field = r.field ? labels[r.field] ?? M?.fields[r.field]?.[0] ?? r.field : null;
  return place && field ? `${field}: ${place}` : place ?? field ?? null;
}
