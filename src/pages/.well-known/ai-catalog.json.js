// AI Catalog (domain-level discovery for MCP Server Cards, SEP-2127): /.well-known/ai-catalog.json
export function GET() {
  const catalog = {
    specVersion: '1.0',
    entries: [{ identifier: 'urn:air:diplomatica.io:mcp:factbook', type: 'application/mcp-server-card+json', url: 'https://diplomatica.io/mcp/server-card' }],
  };
  return new Response(JSON.stringify(catalog, null, 2), { headers: { 'Content-Type': 'application/ai-catalog+json' } });
}
