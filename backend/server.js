"use strict";

const express = require("express");
const path = require("path");

const searchRoutes = require("./routes/search");
const toolsRoutes = require("./routes/tools");
const liveRoutes = require("./routes/live");
const mastraRoutes = require("./routes/mastra");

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

  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: true, limit: "100kb" }));

  app.use("/api", searchRoutes);
  app.use("/api/tools", toolsRoutes);
  app.use("/api/live", liveRoutes);
  app.use("/api/mastra", mastraRoutes);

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
