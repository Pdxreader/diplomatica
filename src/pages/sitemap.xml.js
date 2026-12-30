import { SITE } from '../lib/data.js';
import { SITEMAPS } from '../lib/sitemaps.js';
import { childLastmod } from '../lib/lastmod.js';

// Sitemap index: one child sitemap per kind of page, so Search Console reports each separately.
// Each child reports the newest real lastmod among its URLs, not the build date: the site rebuilds
// several times a day, and a child that always claims "changed today" teaches Google to ignore it
// (Search Console showed children last read 15 Dec 2026 while the index was read daily).
export function GET() {
  const entry = (k) => {
    const d = childLastmod(SITEMAPS[k]().map(([p]) => p));
    return `  <sitemap><loc>${SITE}/sitemap-${k}.xml</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</sitemap>`;
  };
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(SITEMAPS).map(entry).join('\n')}
</sitemapindex>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
