# JARVIS MCP server setup

JARVIS includes its own Mastra MCP server, hosted on the same Render service. It exposes the deterministic JARVIS tools and command workflow over the official Streamable HTTP transport. No separate MCP hosting account or paid model API is required.

## Enable it on Render

1. Open the JARVIS web service in the Render dashboard.
2. Open **Environment**.
3. Add `JARVIS_MCP_ACCESS_TOKEN` with a long random secret (at least 32 random characters). Generate it in a password manager or with a secure random generator.
4. Save changes and redeploy.

Do not commit this secret to GitHub, place it in frontend JavaScript, or share it in screenshots or chat.

## Connect an MCP client

Server URL:

```
https://jarvis-c8gv.onrender.com/api/mastra/mcp
```

Transport: Streamable HTTP.

Every MCP request must include:

```
Authorization: Bearer YOUR_JARVIS_MCP_ACCESS_TOKEN
```

The server exposes the JARVIS current-time tool, intent-routing tool, and command workflow. These are deterministic capabilities; JARVIS's browser-local model remains unchanged.

## Verify

Open `/api/mastra/status`. The MCP server section should show `enabled: true` after the token is configured. A browser GET to the MCP endpoint is not a complete MCP test because MCP uses JSON-RPC over Streamable HTTP. Use a compatible MCP client or MCP Inspector with the bearer token.

If no token is configured, the endpoint returns HTTP 503 and remains closed. Invalid tokens return HTTP 401.
