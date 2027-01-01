"use strict";

const { MCPClient } = require("@mastra/mcp");

function readConfig() {
  const rawUrl = process.env.JARVIS_MCP_SERVER_URL;
  if (!rawUrl) return null;

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("JARVIS_MCP_SERVER_URL must be a valid URL.");
  }

  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocal)) {
    throw new Error("MCP server URL must use HTTPS (HTTP is allowed only for localhost).");
  }
  if (url.username || url.password) {
    throw new Error("Do not put credentials inside JARVIS_MCP_SERVER_URL.");
  }

  return {
    url,
    token: process.env.JARVIS_MCP_SERVER_TOKEN || ""
  };
}

function createClient(config) {
  const headers = config.token
    ? { Authorization: `Bearer ${config.token}` }
    : {};

  return new MCPClient({
    id: "jarvis-remote-mcp-client",
    servers: {
      external: {
        url: config.url,
        requestInit: { headers },
        allowedHosts: [config.url.hostname]
      }
    }
  });
}

async function withMcpClient(callback) {
  const config = readConfig();
  if (!config) {
    const error = new Error("No MCP server is configured.");
    error.code = "MCP_NOT_CONFIGURED";
    throw error;
  }

  const client = createClient(config);
  try {
    return await callback(client);
  } finally {
    await client.disconnect();
  }
}

async function listRemoteTools() {
  return withMcpClient(async client => {
    const tools = await client.listTools();
    return Object.entries(tools).map(([name, tool]) => ({
      name,
      description: typeof tool.description === "string" ? tool.description : ""
    }));
  });
}

async function executeRemoteTool(toolName, args) {
  return withMcpClient(async client => {
    const tools = await client.listTools();
    const tool = tools[toolName];

    if (!tool || typeof tool.execute !== "function") {
      const error = new Error("The requested MCP tool was not found.");
      error.code = "MCP_TOOL_NOT_FOUND";
      throw error;
    }

    return tool.execute(args);
  });
}

module.exports = {
  isConfigured: () => Boolean(process.env.JARVIS_MCP_SERVER_URL),
  listRemoteTools,
  executeRemoteTool
};
