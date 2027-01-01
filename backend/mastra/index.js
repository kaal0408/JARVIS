"use strict";

const { Mastra } = require("@mastra/core");
const { MCPServer } = require("@mastra/mcp");
const { createTool } = require("@mastra/core/tools");
const { createStep, createWorkflow } = require("@mastra/core/workflows");
const { z } = require("zod");

// This deterministic tool does not use a hosted language model or paid API.
const getCurrentTimeTool = createTool({
  id: "get-current-time",
  description: "Return the current server time in ISO 8601 format and UTC timezone.",
  inputSchema: z.object({}),
  outputSchema: z.object({
    iso: z.string(),
    timeZone: z.literal("UTC")
  }),
  execute: async () => ({
    iso: new Date().toISOString(),
    timeZone: "UTC"
  })
});

const commandSchema = z.object({
  intent: z.enum(["chat", "weather", "search", "time", "note", "reminder", "code"]),
  payload: z.record(z.string(), z.unknown()).default({})
});

const jarvisIntentTool = createTool({
  id: "route-jarvis-intent",
  description: "Validate and route an intent produced by JARVIS's browser-local AI model.",
  inputSchema: commandSchema,
  outputSchema: z.object({
    intent: z.string(),
    payload: z.record(z.string(), z.unknown()),
    handledBy: z.string()
  }),
  execute: async ({ intent, payload }) => ({
    intent,
    payload,
    handledBy: "JARVIS browser-local model"
  })
});

// Workflow step 1: normalize and validate the structured command.
const normalizeCommandStep = createStep({
  id: "normalize-jarvis-command",
  inputSchema: commandSchema,
  outputSchema: commandSchema,
  execute: async ({ inputData }) => ({
    intent: inputData.intent,
    payload: inputData.payload || {}
  })
});

// Workflow step 2: dispatch deterministic tools. Language understanding remains
// with JARVIS's existing browser-local model.
const executeCommandStep = createStep({
  id: "execute-jarvis-command",
  inputSchema: commandSchema,
  outputSchema: z.object({
    intent: z.string(),
    payload: z.record(z.string(), z.unknown()),
    handledBy: z.string(),
    result: z.unknown()
  }),
  execute: async ({ inputData }) => {
    if (inputData.intent === "time") {
      const result = await getCurrentTimeTool.execute({});
      return {
        intent: inputData.intent,
        payload: inputData.payload,
        handledBy: "JARVIS workflow → get-current-time",
        result
      };
    }

    const result = await jarvisIntentTool.execute(inputData);
    return {
      ...result,
      handledBy: "JARVIS workflow → route-jarvis-intent",
      result
    };
  }
});

const jarvisCommandWorkflow = createWorkflow({
  id: "jarvis-command-workflow",
  description: "Validate and dispatch a structured JARVIS command through deterministic steps.",
  inputSchema: commandSchema,
  outputSchema: z.object({
    intent: z.string(),
    payload: z.record(z.string(), z.unknown()),
    handledBy: z.string(),
    result: z.unknown()
  })
})
  .then(normalizeCommandStep)
  .then(executeCommandStep)
  .commit();

const mcpServer = new MCPServer({
  id: "jarvis-mcp-server",
  name: "JARVIS MCP Server",
  version: "1.0.0",
  description: "Exposes JARVIS deterministic tools and command workflow over Model Context Protocol.",
  tools: { jarvisIntentTool, getCurrentTimeTool },
  workflows: { jarvisCommandWorkflow }
});

const mastra = new Mastra({
  tools: {
    jarvisIntentTool,
    getCurrentTimeTool
  },
  workflows: {
    jarvisCommandWorkflow
  }
});

module.exports = {
  mastra,
  mcpServer,
  jarvisIntentTool,
  getCurrentTimeTool,
  jarvisCommandWorkflow
};
