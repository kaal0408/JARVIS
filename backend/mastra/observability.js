"use strict";

const crypto = require("node:crypto");

const MAX_EVENTS = 100;
const VALID_OPERATIONS = new Set(["bridge", "workflow"]);
const VALID_STATUSES = new Set(["success", "error", "rejected"]);
const VALID_INTENTS = new Set(["chat", "weather", "search", "time", "note", "reminder", "code", "unknown"]);

const events = [];
let totals = { runs: 0, succeeded: 0, failed: 0, rejected: 0, durationMs: 0 };

function recordExecution({ operation, intent, status, durationMs }) {
  if (!VALID_OPERATIONS.has(operation) || !VALID_STATUSES.has(status)) return;

  const safeIntent = VALID_INTENTS.has(intent) ? intent : "unknown";
  const safeDuration = Number.isFinite(durationMs) ? Math.max(0, Math.round(durationMs)) : 0;
  const event = {
    id: crypto.randomUUID(),
    operation,
    intent: safeIntent,
    status,
    durationMs: safeDuration,
    timestamp: new Date().toISOString()
  };

  events.unshift(event);
  if (events.length > MAX_EVENTS) events.length = MAX_EVENTS;

  totals.runs += 1;
  totals.durationMs += safeDuration;
  if (status === "success") totals.succeeded += 1;
  else if (status === "rejected") totals.rejected += 1;
  else totals.failed += 1;
}

function getObservabilitySummary() {
  return {
    success: true,
    storage: "process-memory",
    maxRecentRuns: MAX_EVENTS,
    totals: {
      runs: totals.runs,
      succeeded: totals.succeeded,
      failed: totals.failed,
      rejected: totals.rejected,
      averageDurationMs: totals.runs
        ? Math.round(totals.durationMs / totals.runs)
        : 0
    },
    recentRuns: events.map(event => ({ ...event }))
  };
}

module.exports = { recordExecution, getObservabilitySummary };
