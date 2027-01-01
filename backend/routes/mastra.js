"use strict";

const crypto = require("node:crypto");
const express = require("express");
const router = express.Router();
const { mastra, jarvisIntentTool, getCurrentTimeTool } = require("../mastra");
const mcpClient = require("../mastra/mcp-client");
const { recordExecution, getObservabilitySummary } = require("../mastra/observability");

const allowed = new Set(["chat", "weather", "search", "time", "note", "reminder", "code"]);

function validateCommand(req, res) {
  const { intent, payload = {} } = req.body || {};
  if (typeof intent !== "string" || !allowed.has(intent)) {
    res.status(400).json({ success: false, error: "Unsupported JARVIS intent." });
    return null;
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    res.status(400).json({ success: false, error: "Payload must be an object." });
    return null;
  }
  return { intent, payload };
}

function authorizeMcp(req, res, next) {
  const expected = process.env.JARVIS_MCP_ACCESS_TOKEN || "";
  const supplied = (req.get("authorization") || "").replace(/^Bearer\\s+/i, "");

  if (!expected) {
    return res.status(503).json({
      success: false,
      error: "MCP access is disabled. Configure JARVIS_MCP_ACCESS_TOKEN first."
    });
  }

  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  const valid = expectedBuffer.length === suppliedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);

  if (!valid) {
    return res.status(401).json({ success: false, error: "Unauthorized MCP request." });
  }
  next();
}

function recordRequest(operation, intent, startedAt, status) {
  recordExecution({
    operation,
    intent,
    status,
    durationMs: Date.now() - startedAt
  });
}

router.get("/status", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    success: true,
    framework: "JARVIS",
    initialized: Boolean(mastra),
    model: "browser-local",
    paidApiRequired: false,
    mode: "browser-model-bridge",
    tools: ["route-jarvis-intent", "get-current-time"],
    workflows: ["jarvis-command-workflow"],
    mcp: {
      configured: mcpClient.isConfigured(),
      accessProtected: Boolean(process.env.JARVIS_MCP_ACCESS_TOKEN),
      server: {
        enabled: Boolean(process.env.JARVIS_MCP_ACCESS_TOKEN),
        endpoint: "/api/mastra/mcp",
        transport: "Streamable HTTP",
        tools: ["getCurrentTimeTool", "jarvisIntentTool", "run_jarvisCommandWorkflow"]
      }
    }
  });
});

// Privacy-safe operational metrics. Request text, payloads, and credentials are never stored.
router.get("/observability", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(getObservabilitySummary());
});

// Existing stable bridge retained for backward compatibility.
router.post("/bridge", async (req, res) => {
  const startedAt = Date.now();
  let intent = "unknown";
  let status = "error";

  try {
    const command = validateCommand(req, res);
    if (!command) {
      status = "rejected";
      return;
    }
    intent = command.intent;

    if (command.intent === "time") {
      const time = await getCurrentTimeTool.execute({});
      status = "success";
      return res.json({
        success: true,
        intent: command.intent,
        payload: command.payload,
        handledBy: "JARVIS current-time tool",
        result: time
      });
    }

    const result = await jarvisIntentTool.execute(command);
    status = "success";
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error("JARVIS bridge error:", error);
    return res.status(500).json({ success: false, error: "JARVIS bridge failed." });
  } finally {
    recordRequest("bridge", intent, startedAt, status);
  }
});

// Existing deterministic workflow endpoint.
router.post("/workflow", async (req, res) => {
  const startedAt = Date.now();
  let intent = "unknown";
  let status = "error";

  try {
    const command = validateCommand(req, res);
    if (!command) {
      status = "rejected";
      return;
    }
    intent = command.intent;

    const workflow = mastra.getWorkflow("jarvisCommandWorkflow");
    const run = await workflow.createRun();
    const result = await run.start({ inputData: command });

    if (result.status !== "success") {
      console.error("JARVIS workflow did not complete:", result.status);
      return res.status(500).json({ success: false, error: "JARVIS workflow did not complete." });
    }

    status = "success";
    return res.json({ success: true, ...result.result });
  } catch (error) {
    console.error("JARVIS workflow error:", error);
    return res.status(500).json({ success: false, error: "JARVIS workflow failed." });
  } finally {
    recordRequest("workflow", intent, startedAt, status);
  }
});

// MCP tool discovery is protected by a server-side bearer token.
router.get("/mcp/tools", authorizeMcp, async (req, res) => {
  try {
    const tools = await mcpClient.listRemoteTools();
    return res.json({ success: true, server: "external", tools });
  } catch (error) {
    const status = error.code === "MCP_NOT_CONFIGURED" ? 503 : 502;
    console.error("JARVIS MCP discovery error:", error.message);
    return res.status(status).json({
      success: false,
      error: status === 503 ? error.message : "Could not discover tools from the MCP server."
    });
  }
});

// Execution requires both server authentication and an explicit confirmation flag.
router.post("/mcp/execute", authorizeMcp, async (req, res) => {
  const { toolName, arguments: toolArguments = {}, confirmed } = req.body || {};

  if (confirmed !== true) {
    return res.status(400).json({
      success: false,
      error: "Set confirmed to true to explicitly approve this MCP tool call."
    });
  }
  if (typeof toolName !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(toolName)) {
    return res.status(400).json({ success: false, error: "A valid MCP toolName is required." });
  }
  if (!toolArguments || typeof toolArguments !== "object" || Array.isArray(toolArguments)) {
    return res.status(400).json({ success: false, error: "Tool arguments must be a JSON object." });
  }

  try {
    const result = await mcpClient.executeRemoteTool(toolName, toolArguments);
    return res.json({ success: true, toolName, result });
  } catch (error) {
    const status = error.code === "MCP_NOT_CONFIGURED" ? 503
      : error.code === "MCP_TOOL_NOT_FOUND" ? 404 : 502;
    console.error("JARVIS MCP execution error:", error.message);
    return res.status(status).json({
      success: false,
      error: status === 503 || status === 404 ? error.message : "MCP tool execution failed."
    });
  }
});

module.exports = router;
