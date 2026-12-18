// Cloudflare Pages Function: the Diplomatica MCP server at https://diplomatica.io/mcp
// It reads the static JSON API from the same deployment, so it needs no database or keys.
import { handleRequest } from '../src/mcp/server.js';

export function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  return handleRequest(request, loadJson, env);
}
