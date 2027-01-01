"use strict";

const express = require("express");
const path = require("path");

const searchRoutes = require("./routes/search");
const toolsRoutes = require("./routes/tools");
const liveRoutes = require("./routes/live");
const mastraRoutes = require("./routes/mastra");
const memoryRoutes = require("./routes/memory");
const { mcpServer } = require("./mastra");
const crypto = require("node:crypto");

function createApp() {
  const app = express();
  const frontendPath = path.join(__dirname, "../frontend");

  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), geolocation=()");
    next();
  });

  // Mount the MCP transport before body parsers so Streamable HTTP can read
  // the original request stream. The endpoint stays closed until a secret is set.
  app.all("/api/mastra/mcp", async (req, res) => {
    const expected = process.env.JARVIS_MCP_ACCESS_TOKEN || "";
    if (!expected) {
      return res.status(503).json({
        success: false,
        error: "MCP server is not enabled. Configure JARVIS_MCP_ACCESS_TOKEN."
      });
    }

    const authorization = req.get("authorization") || "";
    const supplied = authorization.replace(/^Bearer\s+/i, "");
    const expectedBuffer = Buffer.from(expected);
    const suppliedBuffer = Buffer.from(supplied);
    const valid = expectedBuffer.length === suppliedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);

    if (!valid) {
      return res.status(401).json({ success: false, error: "Unauthorized MCP request." });
    }

    try {
      const forwardedProto = String(req.get("x-forwarded-proto") || "https").split(",")[0].trim();
      const host = req.get("host");
      const url = new URL(req.originalUrl, `${forwardedProto}://${host}`);
      await mcpServer.startHTTP({
        url,
        httpPath: "/api/mastra/mcp",
        req,
        res,
        options: { enableDnsRebindingProtection: true, allowedHosts: [new URL(url).hostname] }
      });
    } catch (error) {
      console.error("JARVIS MCP server error:", error);
      if (!res.headersSent) res.status(500).json({ success: false, error: "MCP request failed." });
    }
  });

  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: true, limit: "100kb" }));

  app.use("/api", searchRoutes);
  app.use("/api/tools", toolsRoutes);
  app.use("/api/live", liveRoutes);
  app.use("/api/mastra", mastraRoutes);
  app.use("/api/memory", memoryRoutes);

  const health = (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      success: true,
      name: "JARVIS AI",
      version: "8.0.0",
      status: "online",
      uptime: Math.floor(process.uptime())
    });
  };

  app.get("/api/status", health);
  app.get("/api/health", health);

  app.use(express.static(frontendPath, {
    etag: true,
    maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
  }));

  app.get("/", (req, res) => {
    res.sendFile(path.join(frontendPath, "index.html"));
  });

  app.use("/api", (req, res) => {
    res.status(404).json({
      success: false,
      error: "API route not found."
    });
  });

  app.use((err, req, res, next) => {
    console.error("JARVIS Server Error:", err.message);
    if (res.headersSent) return next(err);

    const status = Number.isInteger(err.status) && err.status >= 400
      ? err.status
      : 500;

    res.status(status).json({
      success: false,
      error: status === 400 ? "Invalid request." : "Internal server error."
    });
  });

  return app;
}

const app = createApp();
const PORT = Number(process.env.PORT) || 3000;

if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log("================================");
    console.log("       J.A.R.V.I.S. AI");
    console.log("================================");
    console.log("Backend: ONLINE");
    console.log("Version: 8.0.0");
    console.log(`Website: http://localhost:${PORT}`);
    console.log(`Health: http://localhost:${PORT}/api/health`);
    console.log("================================");
  });

  const shutdown = signal => {
    console.log(`Received ${signal}; shutting down JARVIS...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

module.exports = app;
module.exports.createApp = createApp;
