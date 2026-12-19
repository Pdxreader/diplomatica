// Daily usage report for the MCP server and API functions (see docs/usage-counts.md).
// Reads the anonymous counts in Workers Analytics Engine dataset diplomatica_usage.
// Needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (permission: Account Analytics Read).
//   node scripts/usage-report.mjs [days=14]
const days = Math.min(Math.max(Number(process.argv[2]) || 14, 1), 90);
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !token) {
  console.error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Account Analytics Read).');
  process.exit(1);
}

async function sql(query) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: query,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Analytics Engine ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text).data;
}

// _sample_interval undoes Analytics Engine sampling, so SUM() gives real call counts.
const rows = await sql(`
  SELECT toStartOfDay(timestamp) AS day, blob1 AS fn, blob2 AS agent, blob3 AS client, blob5 AS tool,
         SUM(_sample_interval) AS calls
  FROM diplomatica_usage
  WHERE timestamp > NOW() - INTERVAL '${days}' DAY
  GROUP BY day, fn, agent, client, tool
  FORMAT JSON`);

const byDay = new Map();
const tally = (map, key, n) => key && map.set(key, (map.get(key) ?? 0) + n);
const agents = new Map(); const clients = new Map(); const tools = new Map(); const fns = new Map();
for (const r of rows) {
  const day = String(r.day).slice(0, 10);
  const n = Number(r.calls) || 0;
  const d = byDay.get(day) ?? { calls: 0, agents: new Set(), mcp: 0 };
  d.calls += n; d.agents.add(r.agent); if (r.fn === 'mcp') d.mcp += n;
  byDay.set(day, d);
  tally(agents, r.agent, n); tally(clients, r.client, n); tally(tools, r.tool, n); tally(fns, r.fn, n);
}

console.log(`Diplomatica MCP + API usage, last ${days} days (UTC days)\n`);
console.log('day         agents  calls   mcp calls');
for (const [day, d] of [...byDay].sort()) console.log(`${day}  ${String(d.agents.size).padStart(6)}  ${String(d.calls).padStart(6)}  ${String(d.mcp).padStart(9)}`);
const top = (title, map) => {
  console.log(`\n${title}`);
  for (const [k, n] of [...map].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`  ${String(n).padStart(7)}  ${k}`);
};
top('Agents (from user agent)', agents);
top('MCP clients (clientInfo on initialize)', clients);
top('MCP tools', tools);
top('Functions', fns);
