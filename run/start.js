"use strict";

const app = require("../backend/server.js");
const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log("================================");
  console.log("       J.A.R.V.I.S. AI");
  console.log("================================");
  console.log("Backend: ONLINE");
  console.log("Version: 8.0.0");
  console.log(`Port: ${PORT}`);
  console.log(`Health: /api/health`);
  console.log("================================");
});

const shutdown = signal => {
  console.log(`Received ${signal}; shutting down JARVIS...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
