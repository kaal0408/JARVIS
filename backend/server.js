const toolsRoutes = require("./routes/tools");

// Import routes
const searchRoutes = require("./routes/search");
const toolsRoutes = require("./routes/tools");

// Register API routes
app.use("/api", searchRoutes);
app.use("/api/tools", toolsRoutes);
