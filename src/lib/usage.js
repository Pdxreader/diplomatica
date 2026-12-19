// Anonymous usage counts for the MCP server and the API functions.
//
// Each call to a Pages Function writes one data point to Cloudflare Workers Analytics
// Engine (binding USAGE, dataset diplomatica_usage), so we can count how many different
// agents and apps use the data each day. Rules, so it never gets in the way of users,
// crawlers or search:
// - writeDataPoint() is fire-and-forget: nothing is awaited, so responses are not slowed.
// - Any error is swallowed, and with no USAGE binding (local dev, tests, previews) it does nothing.
// - Responses, headers and caching are untouched: no cookies, no keys, no redirects.
// - No personal data: no IP address, no query strings, no tool arguments. Only the
//   function, the path's first segments, the agent's self-declared name (user agent and
//   MCP clientInfo, cut short), the MCP method and tool name, country and status class.
// Static files (/v1/*.json, pages) don't run functions and are not counted here; Cloudflare's
// AI Crawl Control covers named crawlers there.

const MAX = 120;
const clip = (s, n = MAX) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

// Known agents and HTTP clients, matched against the user agent. First match wins.
// Names are what we report; anything unmatched is reported by its first product token.
const AGENTS = [
  ['Claude-User', /claude-user/i], ['ClaudeBot', /claudebot/i], ['Claude-SearchBot', /claude-searchbot/i],
  ['Claude Code', /claude-code|claude code/i], ['Claude Desktop', /claude-desktop|claude desktop|claude\/\d/i],
  ['Anthropic', /anthropic/i],
  ['ChatGPT-User', /chatgpt-user/i], ['OAI-SearchBot', /oai-searchbot/i], ['GPTBot', /gptbot/i], ['OpenAI', /openai/i],
  ['Perplexity-User', /perplexity-user/i], ['PerplexityBot', /perplexitybot/i],
  ['Google-Extended', /google-extended/i], ['Gemini', /gemini/i], ['Googlebot', /googlebot/i],
  ['DuckAssistBot', /duckassistbot/i], ['Meta-ExternalAgent', /meta-external/i], ['Bytespider', /bytespider/i],
  ['Amazonbot', /amazonbot/i], ['Applebot', /applebot/i], ['Bingbot', /bingbot/i], ['MistralAI-User', /mistralai/i],
  ['Cursor', /cursor/i], ['Windsurf', /windsurf|codeium/i], ['VS Code', /vscode|visual studio code/i], ['Cline', /\bcline\b/i],
  ['Smithery', /smithery/i], ['Glama', /glama/i], ['MCP Inspector', /mcp-inspector|inspector/i], ['mcp-remote', /mcp-remote/i],
  ['n8n', /\bn8n\b/i], ['Zapier', /zapier/i], ['Make', /integromat|make\.com/i], ['LangChain', /langchain/i],
  ['CrewAI', /crewai/i], ['LlamaIndex', /llama.?index/i], ['Postman', /postman/i], ['RapidAPI', /rapidapi/i],
  ['python-httpx', /python-httpx/i], ['python-requests', /python-requests/i], ['aiohttp', /aiohttp/i],
  ['node-fetch', /node-fetch/i], ['axios', /axios/i], ['undici/node', /undici|^node$/i], ['curl', /^curl\//i],
  ['Go', /go-http-client/i], ['Deno', /deno/i], ['Bun', /\bbun\//i],
  ['Browser', /mozilla\/5\.0/i],
];

export function agentName(ua) {
  const s = clip(ua, 400);
  if (!s) return '(none)';
  for (const [name, re] of AGENTS) if (re.test(s)) return name;
  return clip(s.split(/[\s/;(]/)[0], 40) || '(other)';
}

// First two path segments only, e.g. /v1/workdays/us/2027 -> /v1/workdays
export function pathKey(url) {
  try { return `/${new URL(url).pathname.split('/').filter(Boolean).slice(0, 2).map((p) => clip(p, 40)).join('/')}`; }
  catch { return '/'; }
}

// Pulls the MCP method, tool and client name out of a JSON-RPC body (one message or a batch).
export function mcpSummary(msg) {
  const list = (Array.isArray(msg) ? msg : [msg]).filter((m) => m && typeof m === 'object');
  const first = list.find((m) => m.method === 'tools/call') ?? list[0] ?? {};
  const init = list.find((m) => m.method === 'initialize');
  const ci = init?.params?.clientInfo;
  return {
    method: clip(first.method, 40),
    tool: first.method === 'tools/call' ? clip(first.params?.name, 60) : '',
    client: ci ? clip(`${clip(ci.name, 60)}${ci.version ? ` ${clip(ci.version, 20)}` : ''}`, 80) : '',
    calls: list.length,
  };
}

// Writes one data point. Never throws, never awaits.
export function recordUsage(env, request, response, extra = {}) {
  try {
    const ds = env?.USAGE;
    if (!ds || typeof ds.writeDataPoint !== 'function') return;
    const ua = request.headers.get('user-agent') ?? '';
    const agent = agentName(ua);
    const status = response?.status ?? 0;
    ds.writeDataPoint({
      indexes: [clip(agent, 90)],
      blobs: [
        clip(extra.fn, 40),            // blob1: function (mcp, workdays, ...)
        agent,                         // blob2: agent name
        clip(extra.client, 80),        // blob3: MCP clientInfo name + version
        clip(extra.method, 40),        // blob4: MCP method or HTTP method
        clip(extra.tool, 60),          // blob5: MCP tool name
        pathKey(request.url),          // blob6: path, first two segments
        clip(request.cf?.country, 4),  // blob7: country code
        `${Math.floor(status / 100)}xx`, // blob8: status class
        clip(ua, 200),                 // blob9: user agent, cut short
      ],
      doubles: [1, Number(extra.calls) || 1, status],
    });
  } catch { /* counting must never break a request */ }
}

// Wraps a Pages Function handler so every call is counted after the response is ready.
export function counted(fn, handler) {
  return async (context) => {
    const response = await handler(context);
    recordUsage(context.env, context.request, response, { fn, method: context.request.method });
    return response;
  };
}
