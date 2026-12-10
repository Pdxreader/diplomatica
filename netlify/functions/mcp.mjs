// Netlify Function: the same Diplomatica MCP server as functions/mcp.js, for the
// standby copy of the site on Netlify (see docs/disaster-recovery.md). Cloudflare
// Pages ignores this folder. Like the Cloudflare version, it reads the static JSON
// API from the same deployment, so it needs no database or keys.
import { handleRequest } from '../../src/mcp/server.js';

export default async (request) => {
  const loadJson = async (path) => {
    const res = await fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return handleRequest(request, loadJson);
};

export const config = { path: ['/mcp', '/mcp/'] };
