
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import routes (only once)
const searchRoutes = require("./routes/search");
const toolsRoutes = require("./routes/tools");

// Register API routes
app.use("/api", searchRoutes);
app.use("/api/tools", toolsRoutes);

// Backend status
app.get("/api/status", (req, res) => {
    res.json({
        success: true,
        name: "JARVIS AI",
        message: "JARVIS backend is running!",
        version: "3.0.0"
    });
});

// Frontend folder
const frontendPath = path.join(__dirname, "../frontend");

app.use(express.static(frontendPath));

// Homepage
app.get("/", (req, res) => {
    res.sendFile(path.join(frontendPath, "index.html"));
});

// Unknown API routes
app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        error: "API route not found."
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error("JARVIS Server Error:", err.message);

    res.status(500).json({
        success: false,
        error: "Internal server error."
    });
});

// Start server
app.listen(PORT, () => {
    console.log("================================");
    console.log("       J.A.R.V.I.S. AI");
    console.log("================================");
    console.log("Backend: ONLINE");
    console.log(`Website: http://localhost:${PORT}`);
    console.log(`Status: http://localhost:${PORT}/api/status`);
    console.log("================================");
});

