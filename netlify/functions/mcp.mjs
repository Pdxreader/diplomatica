// Netlify Function: the same Diplomatica MCP server as functions/mcp.js, for the
// standby copy of the site on Netlify (see docs/disaster-recovery.md). Cloudflare
// Pages ignores this folder. Like the Cloudflare version, it reads the static JSON
// API from the same deployment, so it needs no database.
import { handleRequest } from '../../src/mcp/server.js';
import { assetLoader } from '../../src/api/assets-netlify.js';

export default async (request) => {
  const loadJson = assetLoader(request);
  return handleRequest(request, loadJson, process.env);
};

export const config = { path: ['/mcp', '/mcp/'] };
