"use strict";

const { Mastra } = require("@mastra/core");
const { createTool } = require("@mastra/core/tools");
const { z } = require("zod");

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
  tools: { jarvisIntentTool }
});

module.exports = { mastra, jarvisIntentTool };
