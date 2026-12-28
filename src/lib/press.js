// Press and Updates (/press/ and /{lang}/press/): one short update a month on what
// Diplomatica shipped and how search engines and AI systems use it. The figures live
// here, once, with where each comes from; the words are in src/i18n/press/{lang}.js.
// Human visit counts are left out on purpose until they grow (Jed, 2026-12-20).
//
// To add a month: put a new entry first in PRESS_UPDATES (same shape), add its text
// under `updates[id]` in every language file, and draw its image (pressImage below
// works for any update with `crawlers`). tests/press.test.mjs checks the rest.
export const PRESS_DIR = '/press';
export const REPO_URL = 'https://github.com/pdxreader/diplomatica';

// Where a figure comes from. `url` is linked on the page when the source is public.
export const PRESS_SOURCES = {
  sitemaps: { name: 'Diplomatica sitemaps', url: '/sitemap.xml' },
  gsc: { name: 'Google Search Console', url: 'https://search.google.com/search-console/about' },
  crawl: { name: 'Cloudflare AI Crawl Control', url: 'https://developers.cloudflare.com/ai-crawl-control/' },
  github: { name: 'GitHub (merged pull requests)', url: `${REPO_URL}/pulls?q=is%3Apr+is%3Amerged` },
  site: { name: 'Diplomatica', url: '/countries/' },
};

export const PRESS_UPDATES = [
  {
    id: '2026-12',
    published: '2026-12-20',
    period: { from: '2026-12-01', to: '2026-12-20' },
    // Key figures. `asOf` is the day the figure describes; `from`/`to` a span.
    stats: [
      { key: 'pages', value: 11861, asOf: '2026-12-20', source: 'sitemaps' },
      { key: 'languages', value: 9, asOf: '2026-12-20', source: 'site' },
      { key: 'places', value: 261, asOf: '2026-12-20', source: 'site' },
      { key: 'images', value: 8530, asOf: '2026-12-20', source: 'sitemaps' },
      { key: 'indexed', value: 5780, asOf: '2026-12-13', source: 'gsc' },
      { key: 'impressions', value: 99800, from: '2026-12-01', to: '2026-12-20', source: 'gsc' },
      { key: 'crawlerRequests', value: 198000, about: true, extra: 17, from: '2026-12-01', to: '2026-12-20', source: 'crawl' },
      { key: 'assistantFetches', value: 2100, about: true, from: '2026-12-01', to: '2026-12-20', source: 'crawl' },
      { key: 'updates', value: 89, from: '2026-12-03', to: '2026-12-20', source: 'github' },
    ],
    // Live look-ups by AI assistants answering a person's question (user agents).
    assistants: [['Claude-User', 1030], ['ChatGPT-User', 859], ['DuckAssistBot', 225]],
    // Busiest crawlers, requests allowed in the period.
    crawlers: [['Googlebot', 38700], ['PerplexityBot', 37000], ['ClaudeBot', 24800], ['Meta-ExternalAgent', 24200], ['GPTBot', 21400], ['Bytespider', 20900], ['OAI-SearchBot', 15200]],
    // What shipped, newest first. `tr`: the linked page has translated versions.
    shipped: [
      { key: 'ciaFixer', date: '2026-12-18', path: '/fix-cia-world-factbook-links/', tr: true },
      { key: 'advisories', date: '2026-12-17', path: '/travel-advisories/alerts/', tr: true },
      { key: 'time', date: '2026-12-17', path: '/time/', tr: true },
      { key: 'food', date: '2026-12-16', path: '/food/', tr: true },
      { key: 'brand', date: '2026-12-16', path: '/brand/', tr: true },
      { key: 'claude', date: '2026-12-15', path: 'https://claude.ai/directory/diplomatica-factbook' },
      { key: 'monitor', date: '2026-12-15', path: '/world-monitor/', tr: true },
      { key: 'compare', date: '2026-12-15', path: '/compare/', tr: true },
      { key: 'search', date: '2026-12-13', path: '/search/', tr: true },
      { key: 'widgets', date: '2026-12-13', path: '/widgets/', tr: true },
      { key: 'airports', date: '2026-12-12', path: '/airports/', tr: true },
      { key: 'guides', date: '2026-12-12', path: '/guides/', tr: true },
      { key: 'finance', date: '2026-12-11', path: '/finance/', tr: true },
      { key: 'languages', date: '2026-12-10', path: '/', tr: true },
      { key: 'teach', date: '2026-12-10', path: '/teach/' },
      { key: 'security', date: '2026-12-09', path: '/security/' },
      { key: 'holidays', date: '2026-12-08', path: '/holidays/' },
      { key: 'api', date: '2026-12-06', path: '/data/' },
      { key: 'countries', date: '2026-12-03', path: '/countries/', tr: true },
      { key: 'launch', date: '2026-12-02', path: '/', tr: true },
    ],
    // Where the data is listed outside the site.
    listings: [
      ['Hugging Face', 'https://huggingface.co/datasets/jedduffield/diplomatica-factbook'],
      ['Zenodo', 'https://doi.org/10.5281/zenodo.24967034'],
      ['Kaggle', 'https://www.kaggle.com/datasets/gsegdmoney/diplomatica-factbook-open-country-facts'],
      ['MCP Registry', 'https://registry.modelcontextprotocol.io/v0/servers?search=io.diplomatica/factbook'],
      ['Glama', 'https://glama.ai/mcp/connectors/io.diplomatica/factbook'],
      ['Postman', 'https://www.postman.com/diplomatica/diplomatica-factbook-api'],
      ['RapidAPI', 'https://rapidapi.com/jedduffield/api/diplomatica-factbook1'],
    ],
    gif: { path: `${PRESS_DIR}/diplomatica-december-2026-highlights.gif`, width: 1200, height: 675, bytes: 4631349 },
    poster: { path: `${PRESS_DIR}/diplomatica-december-2026-highlights-11861-pages.webp`, small: `${PRESS_DIR}/diplomatica-december-2026-highlights-11861-pages-600.webp`, width: 1200, height: 675 },
  },
];

export const LATEST = PRESS_UPDATES[0];
export const PRESS_MODIFIED = LATEST.published;
export const statOf = (u, key) => u.stats.find((s) => s.key === key);
export const pressImagePath = (u) => `/media/press/diplomatica-${monthSlug(u.id)}-milestones-and-ai-crawlers.svg`;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const monthSlug = (id) => { const [y, m] = id.split('-'); return `${MONTHS[+m - 1]}-${y}`; };
const monthName = (id) => { const [y, m] = id.split('-'); return `${MONTHS[+m - 1][0].toUpperCase()}${MONTHS[+m - 1].slice(1)} ${y}`; };

// All images of the press page, for the image sitemap.
export const pressImages = () => PRESS_UPDATES.flatMap((u) => [pressImagePath(u), u.poster.path]);

// ---- The drawn image: key figures and the busiest crawlers -------------------------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const fmt = (n) => n.toLocaleString('en-US');
const W = 1200, H = 760;

export const pressImage = (u = LATEST) => ({
  path: pressImagePath(u), width: W, height: H,
  name: `Diplomatica in ${monthName(u.id)}: milestones and AI crawler requests`,
  alt: `Diplomatica in ${monthName(u.id)}: ${fmt(statOf(u, 'pages').value)} pages in 9 languages, ${fmt(statOf(u, 'indexed').value)} in Google's index, about ${fmt(statOf(u, 'assistantFetches').value)} live AI assistant look-ups, and a bar chart of requests from the busiest search and AI crawlers, led by ${u.crawlers[0][0]} and ${u.crawlers[1][0]}.`,
  caption: `Diplomatica in ${monthName(u.id)}: milestones and AI crawler requests`,
});

export function pressSvg(u = LATEST) {
  const tiles = [['pages', 'pages in 9 languages'], ['indexed', 'pages in Google’s index'], ['impressions', 'Google search impressions'], ['assistantFetches', 'live AI assistant look-ups']]
    .map(([k, label], i) => {
      const s = statOf(u, k);
      const x = 40 + i * 285;
      return `<g transform="translate(${x} 104)"><rect class="tile" width="265" height="112" rx="10"/><text class="big" x="20" y="58">${s.about ? '~' : ''}${fmt(s.value)}</text><text class="lab" x="20" y="88">${esc(label)}</text></g>`;
    }).join('\n');
  const max = Math.max(...u.crawlers.map(([, n]) => n));
  const top = 300, row = 52, x0 = 250, bw = 820;
  const bars = u.crawlers.map(([name, n], i) => {
    const y = top + i * row;
    const w = Math.max(4, Math.round((n / max) * bw));
    return `<text class="bot" x="${x0 - 14}" y="${y + 24}" text-anchor="end">${esc(name)}</text><path class="bar" d="M${x0} ${y + 6}h${w - 4}a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4h-${w - 4}z"/><text class="val" x="${x0 + w + 10}" y="${y + 25}">${fmt(n)}</text>`;
  }).join('\n');
  const range = `${monthName(u.id).split(' ')[0]} ${+u.period.from.slice(8)} to ${+u.period.to.slice(8)}, ${u.id.slice(0, 4)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(pressImage(u).name)}</title>
<desc id="d">${esc(pressImage(u).alt)} ${esc(u.crawlers.map(([b, n]) => `${b} ${fmt(n)}`).join(', '))}.</desc>
<style>
.bg{fill:#fbfaf7}.h{font:700 28px ${FONT};fill:#0b2f33}.s{font:16px ${FONT};fill:#4a5a5c}.tile{fill:#eef5f4;stroke:#cfe3e4}
.big{font:700 38px ${FONT};fill:#0b4a52}.lab{font:15px ${FONT};fill:#2c3a3c}.h2{font:600 19px ${FONT};fill:#0b2f33}
.bot{font:15px ${FONT};fill:#2c3a3c}.val{font:600 15px ${FONT};fill:#1a1d21}.bar{fill:#0e5a63}.grid{stroke:#d8dedd}.f{font:13px ${FONT};fill:#4a5a5c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.h,.h2{fill:#eef3f3}.s,.f{fill:#a9b6b8}.tile{fill:#17282a;stroke:#24413f}.big{fill:#f3d9a4}.lab,.bot{fill:#d5dedf}.val{fill:#eef3f3}.bar{fill:#4fb0b7}.grid{stroke:#2a3336}}
</style>
<rect class="bg" width="${W}" height="${H}"/>
<text class="h" x="40" y="52">${esc(`Diplomatica in ${monthName(u.id)}`)}</text>
<text class="s" x="40" y="80">${esc(`Milestones, ${range}`)}</text>
${tiles}
<text class="h2" x="40" y="270">${esc(`Requests from the busiest search and AI crawlers, ${range}`)}</text>
<path class="grid" d="M${x0} ${top - 4}v${u.crawlers.length * row + 4}"/>
${bars}
<text class="f" x="40" y="${H - 38}">${esc(`Sources: Diplomatica sitemaps (pages), Google Search Console (index as of ${statOf(u, 'indexed').asOf}, impressions), Cloudflare AI Crawl Control (crawlers, assistants).`)}</text>
<text class="f" x="40" y="${H - 16}">Diplomatica, CC BY 4.0 · diplomatica.io/press/</text>
</svg>`;
}
