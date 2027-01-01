"use strict";

const express = require("express");
const router = express.Router();
const { mastra, jarvisIntentTool } = require("../mastra");

router.get("/status", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    success: true,
    framework: "Mastra",
    initialized: Boolean(mastra),
    model: "browser-local",
    paidApiRequired: false,
    mode: "browser-model-bridge",
    tools: ["route-jarvis-intent"]
  });
});

// The browser's existing local model remains responsible for language reasoning.
// This bridge lets it hand structured intent to Mastra without sending prompts
// to a paid hosted model or requiring Ollama on another machine.
router.post("/bridge", async (req, res) => {
  try {
    const { intent, payload = {} } = req.body || {};
    const allowed = new Set(["chat", "weather", "search", "time", "note", "reminder", "code"]);
    if (typeof intent !== "string" || !allowed.has(intent)) {
      return res.status(400).json({ success: false, error: "Unsupported JARVIS intent." });
    }
    const result = await jarvisIntentTool.execute({ intent, payload });
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error("Mastra bridge error:", error);
    return res.status(500).json({ success: false, error: "Mastra bridge failed." });
  }
});

module.exports = router;
