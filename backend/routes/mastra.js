"use strict";

const express = require("express");
const router = express.Router();
const { mastra, jarvisIntentTool, getCurrentTimeTool } = require("../mastra");

router.get("/status", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    success: true,
    framework: "Mastra",
    initialized: Boolean(mastra),
    model: "browser-local",
    paidApiRequired: false,
    mode: "browser-model-bridge",
    tools: ["route-jarvis-intent", "get-current-time"]
  });
});

// The browser-local model remains responsible for language reasoning.
// Mastra validates the intent and executes deterministic tools without a hosted LLM.
router.post("/bridge", async (req, res) => {
  try {
    const { intent, payload = {} } = req.body || {};
    const allowed = new Set(["chat", "weather", "search", "time", "note", "reminder", "code"]);

    if (typeof intent !== "string" || !allowed.has(intent)) {
      return res.status(400).json({ success: false, error: "Unsupported JARVIS intent." });
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return res.status(400).json({ success: false, error: "Payload must be an object." });
    }

    if (intent === "time") {
      const time = await getCurrentTimeTool.execute({});
      return res.json({
        success: true,
        intent,
        payload,
        handledBy: "Mastra get-current-time tool",
        result: time
      });
    }

    const result = await jarvisIntentTool.execute({ intent, payload });
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error("Mastra bridge error:", error);
    return res.status(500).json({ success: false, error: "Mastra bridge failed." });
  }
});

module.exports = router;
