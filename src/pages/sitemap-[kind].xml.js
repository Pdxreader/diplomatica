import { SITE } from '../lib/data.js';
import { pageLastmod } from '../lib/lastmod.js';
import { SITEMAPS } from '../lib/sitemaps.js';

export function getStaticPaths() {
  return Object.keys(SITEMAPS).map((kind) => ({ params: { kind } }));
}

// Each URL reports when its content really changed (src/lib/lastmod.js), or no lastmod at all.
const lastmod = (p) => { const d = pageLastmod(p); return d ? `<lastmod>${d}</lastmod>` : ''; };

export function GET({ params }) {
  const urls = SITEMAPS[params.kind]();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(([p, pr, images = []]) => `  <url><loc>${SITE}${p}</loc>${lastmod(p)}<priority>${pr.toFixed(1)}</priority>${images.map((i) => `<image:image><image:loc>${SITE}${i}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
