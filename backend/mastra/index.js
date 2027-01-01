"use strict";

const { Mastra } = require("@mastra/core");
const { createTool } = require("@mastra/core/tools");
const { z } = require("zod");

// Mastra tool pattern adapted from the official @mastra/core tool API.
// This tool needs no language-model provider or external API.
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

const jarvisIntentTool = createTool({
  id: "route-jarvis-intent",
  description: "Validate and route an intent produced by JARVIS's browser-local AI model.",
  inputSchema: z.object({
    intent: z.enum(["chat", "weather", "search", "time", "note", "reminder", "code"]),
    payload: z.record(z.string(), z.unknown()).default({})
  }),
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

const mastra = new Mastra({
  tools: {
    jarvisIntentTool,
    getCurrentTimeTool
  }
});

module.exports = { mastra, jarvisIntentTool, getCurrentTimeTool };
