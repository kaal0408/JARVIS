# JARVIS remote MCP setup

JARVIS can connect to one trusted remote Model Context Protocol (MCP) server through Mastra. The existing browser-local AI model, chat, voice, language switching, and workflow endpoints remain separate and continue to work without a hosted AI model API.

## Render environment variables

Configure these in the JARVIS Render service under **Environment**:

- `JARVIS_MCP_SERVER_URL`: the remote MCP server's Streamable HTTP endpoint. Use an HTTPS URL. HTTP is accepted only for localhost development.
- `JARVIS_MCP_SERVER_TOKEN`: optional bearer token required by that remote MCP server.
- `JARVIS_MCP_ACCESS_TOKEN`: a long, random secret used to protect JARVIS's MCP discovery and execution endpoints. Do not expose this value in frontend JavaScript or public chat messages.

If `JARVIS_MCP_SERVER_URL` is empty, MCP remains unconfigured and all existing JARVIS features continue to work. Generate a strong access token rather than reusing a password.

## Protected endpoints

All endpoints below are relative to `/api/mastra`:

- `GET /mcp/tools` — discover tool names and descriptions.
- `POST /mcp/execute` — execute one discovered tool.

Send `Authorization: Bearer YOUR_JARVIS_MCP_ACCESS_TOKEN` with both requests.

Example execution body:

```json
{
  "toolName": "external_example_tool",
  "arguments": {},
  "confirmed": true
}
```

The `confirmed: true` field is required so an execution cannot happen accidentally. Use only MCP servers you trust: their tools may read or change data in connected services. A remote server may also require its own credentials or paid service account; MCP itself is an open protocol, not a guarantee that every connected service is free.

## Test

1. Open `/api/mastra/status` and confirm the `mcp` status object is present.
2. Use Hoppscotch to call `GET /api/mastra/mcp/tools` with the JARVIS bearer token.
3. Confirm the returned tool list matches the trusted MCP server.
4. Only then test a harmless, read-only tool using the execute endpoint and `confirmed: true`.

Do not paste either token into the browser console, screenshots, GitHub, or this chat.
