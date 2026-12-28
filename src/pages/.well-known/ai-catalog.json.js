// AI Catalog (domain-level discovery for MCP Server Cards, SEP-2127): /.well-known/ai-catalog.json
export function GET() {
  const catalog = {
    specVersion: '1.0',
    entries: [{
      identifier: 'urn:air:diplomatica.io:mcp:factbook',
      displayName: 'Diplomatica Factbook MCP server',
      type: 'application/mcp-server-card+json',
      url: 'https://diplomatica.io/mcp/server-card',
      representativeQueries: ['What is the population of Japan?', 'Which countries have the highest GDP per capita?', 'Is 24 December a working day in Germany?', 'What are the current travel advisories for Egypt?'],
    }],
  };
  return new Response(JSON.stringify(catalog, null, 2), { headers: { 'Content-Type': 'application/ai-catalog+json' } });
}
