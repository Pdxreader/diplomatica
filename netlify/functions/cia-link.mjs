// Netlify Function: the same dead CIA World Factbook link resolver and cia.gov path
// redirects as functions/v1/cia-link.js, for the standby copy of the site on Netlify.
import { createCiaLinks } from '../../src/api/cia-link.js';

export default async (request) => {
  const loadJson = async (path) => {
    const res = await fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return createCiaLinks(loadJson)(request);
};

export const config = { path: ['/v1/cia-link', '/the-world-factbook', '/the-world-factbook/*', '/library/publications/*', '/cia/publications/*'] };
