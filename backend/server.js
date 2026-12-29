const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// API routes
const searchRoutes = require("./routes/search");
app.use("/api", searchRoutes);

// Backend status
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    message: "JARVIS backend is running!"
  });
});

// Frontend files
const frontendPath = path.join(__dirname, "../frontend");
app.use(express.static(frontendPath));

// Homepage
app.get("/", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

// Start server
app.listen(PORT, () => {
  console.log("================================");
  console.log("       J.A.R.V.I.S. AI");
  console.log("================================");
  console.log(`Website: http://localhost:${PORT}`);
  console.log("Backend: Running");
});
