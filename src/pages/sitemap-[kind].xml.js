import { SITE } from '../lib/data.js';
import { BUILD_DATE, countryUpdated } from '../lib/seo.js';
import { SITEMAPS } from '../lib/sitemaps.js';

export function getStaticPaths() {
  return Object.keys(SITEMAPS).map((kind) => ({ params: { kind } }));
}

// Country pages report when their facts or layout last changed; other pages, the build date.
const lastmod = (p) => { const m = p.match(/^\/country\/([^/]+)\/$/); return m ? countryUpdated(m[1]) : BUILD_DATE; };

export function GET({ params }) {
  const urls = SITEMAPS[params.kind]();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([p, pr]) => `  <url><loc>${SITE}${p}</loc><lastmod>${lastmod(p)}</lastmod><priority>${pr.toFixed(1)}</priority></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
