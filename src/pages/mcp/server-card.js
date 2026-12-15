// MCP Server Card (SEP-2127) at <streamable-http-url>/server-card, so clients and registries can
// discover the remote MCP server before connecting. Built from the live server's own metadata.
import { SERVER_INFO, PROTOCOL_VERSIONS } from '../../mcp/server.js';
import serverJson from '../../../server.json' with { type: 'json' };

export function serverCard() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: serverJson.name,
    title: SERVER_INFO.title,
    description: serverJson.description,
    version: SERVER_INFO.version,
    websiteUrl: serverJson.websiteUrl,
    icons: SERVER_INFO.icons,
    remotes: [{ type: 'streamable-http', url: serverJson.remotes[0].url, supportedProtocolVersions: PROTOCOL_VERSIONS }],
  };
}

export function GET() {
  return new Response(JSON.stringify(serverCard(), null, 2), { headers: { 'Content-Type': 'application/mcp-server-card+json' } });
}
