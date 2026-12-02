// The site's URL list, grouped for the sitemap index and IndexNow.
import { getEntities, publicFields } from './data.js';

export const SITEMAPS = {
  pages: () => [
    ['/', 1.0], ['/countries/', 0.9], ['/rank/', 0.8], ['/fields/', 0.7], ['/data/', 0.8],
    ['/compare/', 0.5], ['/sources/', 0.5], ['/about/', 0.4],
  ],
  countries: () => getEntities().map((e) => [`/country/${e.id}/`, e.kind === 'sovereign' ? 0.9 : 0.7]),
  rankings: () => publicFields().filter((f) => f.rankable).map((f) => [`/rank/${f.key}/`, 0.8]),
  fields: () => publicFields().map((f) => [`/field/${f.key}/`, 0.6]),
};

export const allPaths = () => Object.values(SITEMAPS).flatMap((fn) => fn().map(([p]) => p));
