"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../backend/server");
const jarvisNlu = require("../frontend/js/nlu.js");

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (!server) return;
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});

test("health endpoint reports JARVIS online without caching", async () => {
  const response = await fetch(baseUrl + "/api/health");
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.name, "JARVIS AI");
  assert.equal(data.status, "online");
  assert.match(response.headers.get("cache-control") || "", /no-store/);
});

test("legacy status endpoint remains available", async () => {
  const response = await fetch(baseUrl + "/api/status");
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.version, "8.0.0");
});

test("weather endpoint rejects a missing city", async () => {
  const response = await fetch(baseUrl + "/api/live/weather");
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
});

test("persistent memory requires a private per-browser key", async () => {
  const response = await fetch(baseUrl + "/api/memory");
  const data = await response.json();
  assert.equal(response.status, 401);
  assert.equal(data.success, false);
});

test("persistent memory reports missing database configuration", async () => {
  const response = await fetch(baseUrl + "/api/memory", {
    headers: {"x-jarvis-memory-key": "A".repeat(43)}
  });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /DATABASE_URL/);
});

test("unknown API routes return JSON 404", async () => {
  const response = await fetch(baseUrl + "/api/not-a-route");
  const data = await response.json();

  assert.equal(response.status, 404);
  assert.equal(data.success, false);
});

test("home page is served", async () => {
  const response = await fetch(baseUrl + "/");
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /JARVIS AI 8\.0/);
});

test("security headers are present", async () => {
  const response = await fetch(baseUrl + "/api/health");

  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
});

test("PWA manifest and service worker are served", async () => {
  const manifestResponse = await fetch(baseUrl + "/manifest.json");
  const manifest = await manifestResponse.json();
  const workerResponse = await fetch(baseUrl + "/service-worker.js");
  const worker = await workerResponse.text();

  assert.equal(manifestResponse.status, 200);
  assert.equal(manifest.short_name, "JARVIS");
  assert.equal(manifest.icons[0].src, "icons/jarvis-icon.svg");
  assert.equal(workerResponse.status, 200);
  assert.match(worker, /jarvis-static-v33/);
  assert.ok(worker.includes("url.pathname.startsWith"));
});

test("Mastra status exposes registered deterministic tools", async () => {
  const response = await fetch(baseUrl + "/api/mastra/status");
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.framework, "JARVIS");
  assert.ok(data.tools.includes("get-current-time"));
});

test("Mastra time intent executes the current-time tool without a model API", async () => {
  const response = await fetch(baseUrl + "/api/mastra/bridge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ intent: "time", payload: {} })
  });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.handledBy, "JARVIS current-time tool");
  assert.match(data.result.iso, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(data.result.timeZone, "UTC");
});

test("Mastra bridge rejects unsupported intents", async () => {
  const response = await fetch(baseUrl + "/api/mastra/bridge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ intent: "execute-shell", payload: {} })
  });
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
});

test("Mastra status exposes the registered command workflow", async () => {
  const response = await fetch(baseUrl + "/api/mastra/status");
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.ok(data.workflows.includes("jarvis-command-workflow"));
});

test("Mastra workflow validates and dispatches a time command", async () => {
  const response = await fetch(baseUrl + "/api/mastra/workflow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ intent: "time", payload: {} })
  });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.intent, "time");
  assert.equal(data.handledBy, "JARVIS workflow → get-current-time");
  assert.match(data.result.iso, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(data.result.timeZone, "UTC");
});

test("Mastra workflow routes non-time commands without a hosted model", async () => {
  const response = await fetch(baseUrl + "/api/mastra/workflow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ intent: "chat", payload: { message: "Hello JARVIS" } })
  });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.intent, "chat");
  assert.equal(data.result.handledBy, "JARVIS browser-local model");
});

test("Mastra workflow rejects unsupported commands", async () => {
  const response = await fetch(baseUrl + "/api/mastra/workflow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ intent: "execute-shell", payload: {} })
  });
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
});

test("MCP tool routes stay protected when no access token is configured", async () => {
  const previous = process.env.JARVIS_MCP_ACCESS_TOKEN;
  delete process.env.JARVIS_MCP_ACCESS_TOKEN;
  try {
    const response = await fetch(baseUrl + "/api/mastra/mcp/tools");
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.equal(data.success, false);
  } finally {
    if (previous === undefined) delete process.env.JARVIS_MCP_ACCESS_TOKEN;
    else process.env.JARVIS_MCP_ACCESS_TOKEN = previous;
  }
});

test("MCP tool execution requires an explicit confirmation flag", async () => {
  const previous = process.env.JARVIS_MCP_ACCESS_TOKEN;
  process.env.JARVIS_MCP_ACCESS_TOKEN = "unit-test-token";
  try {
    const response = await fetch(baseUrl + "/api/mastra/mcp/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer unit-test-token"
      },
      body: JSON.stringify({ toolName: "external_demo", arguments: {}, confirmed: false })
    });
    const data = await response.json();
    assert.equal(response.status, 400);
    assert.equal(data.success, false);
  } finally {
    if (previous === undefined) delete process.env.JARVIS_MCP_ACCESS_TOKEN;
    else process.env.JARVIS_MCP_ACCESS_TOKEN = previous;
  }
});


test("JARVIS hosted MCP server stays disabled until an access token is configured", async () => {
  const previous = process.env.JARVIS_MCP_ACCESS_TOKEN;
  delete process.env.JARVIS_MCP_ACCESS_TOKEN;
  try {
    const response = await fetch(baseUrl + "/api/mastra/mcp");
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.equal(data.success, false);
  } finally {
    if (previous === undefined) delete process.env.JARVIS_MCP_ACCESS_TOKEN;
    else process.env.JARVIS_MCP_ACCESS_TOKEN = previous;
  }
});

test("JARVIS hosted MCP server rejects invalid bearer tokens", async () => {
  const previous = process.env.JARVIS_MCP_ACCESS_TOKEN;
  process.env.JARVIS_MCP_ACCESS_TOKEN = "unit-test-secret";
  try {
    const response = await fetch(baseUrl + "/api/mastra/mcp", {
      headers: { Authorization: "Bearer wrong-token" }
    });
    const data = await response.json();
    assert.equal(response.status, 401);
    assert.equal(data.success, false);
  } finally {
    if (previous === undefined) delete process.env.JARVIS_MCP_ACCESS_TOKEN;
    else process.env.JARVIS_MCP_ACCESS_TOKEN = previous;
  }
});


test("JARVIS bilingual parser identifies weather and extracts English city", () => {
  const result = jarvisNlu.parse("What's the weather like in Jaipur?");
  assert.equal(result.intent, "weather");
  assert.equal(result.entities.city, "Jaipur");
});

test("JARVIS bilingual parser identifies Hindi weather city", () => {
  const result = jarvisNlu.parse("जयपुर का मौसम");
  assert.equal(result.intent, "weather");
  assert.equal(result.entities.city, "जयपुर");
});

test("JARVIS dialogue parser leaves missing weather city empty for clarification", () => {
  const result = jarvisNlu.parse("weather");
  assert.equal(result.intent, "weather");
  assert.equal(result.entities.city, "");
});

test("JARVIS parser extracts news topic and memory text", () => {
  assert.equal(jarvisNlu.parse("latest news about technology").entities.query, "technology");
  assert.equal(jarvisNlu.parse("remember my preferred language is Hindi").entities.text, "my preferred language is Hindi");
});

test("JARVIS parser recognizes task, time and calendar intents", () => {
  assert.equal(jarvisNlu.parse("add task finish homework").intent, "task_add");
  assert.equal(jarvisNlu.parse("what time is it").intent, "time");
  assert.equal(jarvisNlu.parse("create an HTML calendar").intent, "calendar_html");
});
