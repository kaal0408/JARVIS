"use strict";

const express = require("express");
const router = express.Router();
const { mastra, jarvisIntentTool, getCurrentTimeTool } = require("../mastra");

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

router.get("/status", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    success: true,
    framework: "Mastra",
    initialized: Boolean(mastra),
    model: "browser-local",
    paidApiRequired: false,
    mode: "browser-model-bridge",
    tools: ["route-jarvis-intent", "get-current-time"],
    workflows: ["jarvis-command-workflow"]
  });
});

// Existing stable bridge retained for backward compatibility.
router.post("/bridge", async (req, res) => {
  try {
    const command = validateCommand(req, res);
    if (!command) return;

    if (command.intent === "time") {
      const time = await getCurrentTimeTool.execute({});
      return res.json({
        success: true,
        intent: command.intent,
        payload: command.payload,
        handledBy: "Mastra get-current-time tool",
        result: time
      });
    }

    const result = await jarvisIntentTool.execute(command);
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error("Mastra bridge error:", error);
    return res.status(500).json({ success: false, error: "Mastra bridge failed." });
  }
});

// New workflow endpoint: executes the command through registered Mastra steps.
router.post("/workflow", async (req, res) => {
  try {
    const command = validateCommand(req, res);
    if (!command) return;

    const workflow = mastra.getWorkflow("jarvisCommandWorkflow");
    const run = await workflow.createRun();
    const result = await run.start({ inputData: command });

    if (result.status !== "success") {
      console.error("Mastra workflow did not complete:", result.status);
      return res.status(500).json({ success: false, error: "Mastra workflow did not complete." });
    }

    return res.json({ success: true, ...result.result });
  } catch (error) {
    console.error("Mastra workflow error:", error);
    return res.status(500).json({ success: false, error: "Mastra workflow failed." });
  }
});

module.exports = router;
