// Cloudflare Pages Function: the Diplomatica MCP server at https://diplomatica.io/mcp
// It reads the static JSON API from the same deployment, so it needs no database or keys.
// Each call is counted anonymously (src/lib/usage.js): no IPs, no arguments, no added latency.
import { handleRequest } from '../src/mcp/server.js';
import { createPageChecker, LIMITS } from '../src/api/cia-page-check.js';
import { recordUsage, mcpSummary } from '../src/lib/usage.js';

export async function onRequest({ request, env }) {
  const loadJson = async (path) => {
    const res = await env.ASSETS.fetch(new URL(path, request.url));
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  // check_page_for_cia_links opens a web page. Agents often share one server address, so the
  // per-address limit is higher here than on the website.
  const checker = createPageChecker({ loadJson });
  const checkPage = (page) => checker(page, { ip: request.headers.get('cf-connecting-ip'), perMinute: LIMITS.perAgentServer });
  let summary = { method: request.method };
  const response = await handleRequest(request, loadJson, (msg) => { summary = mcpSummary(msg); }, { checkPage });
  recordUsage(env, request, response, { fn: 'mcp', ...summary });
  return response;
}
