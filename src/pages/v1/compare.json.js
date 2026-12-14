// The curated country vs country comparisons, with links to each page and its JSON.
import { getPairs } from '../../lib/versus.js';
import { SITE } from '../../lib/data.js';

export function GET() {
  return new Response(JSON.stringify({
    note: 'Curated comparisons with their own pages. Any two places can be compared with /v1/entities/{id}.json or the tool at /compare/?a={id}&b={id}.',
    count: getPairs().length,
    pairs: getPairs().map((p) => ({ pair: p.slug, a: p.a.id, b: p.b.id, name: `${p.a.name} vs ${p.b.name}`, url: `${SITE}/compare/${p.slug}/`, markdown: `${SITE}/compare/${p.slug}.md`, json: `${SITE}/v1/compare/${p.slug}.json` })),
  }));
}
