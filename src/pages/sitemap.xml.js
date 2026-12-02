import { SITE, getEntities, publicFields } from '../lib/data.js';

export function GET() {
  const urls = ['/', '/countries/', '/fields/', '/rank/', '/compare/', '/data/', '/sources/', '/about/',
    ...getEntities().map((e) => `/country/${e.id}/`),
    ...publicFields().map((f) => `/field/${f.key}/`),
    ...publicFields().filter((f) => f.rankable).map((f) => `/rank/${f.key}/`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
