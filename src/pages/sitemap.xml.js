import { SITE } from '../lib/data.js';
import { BUILD_DATE } from '../lib/seo.js';
import { SITEMAPS } from '../lib/sitemaps.js';

// Sitemap index: one child sitemap per kind of page, so Search Console reports each separately.
export function GET() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(SITEMAPS).map((k) => `  <sitemap><loc>${SITE}/sitemap-${k}.xml</loc><lastmod>${BUILD_DATE}</lastmod></sitemap>`).join('\n')}
</sitemapindex>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
