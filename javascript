
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend website
const frontendPath = path.join(__dirname, "../frontend");
app.use(express.static(frontendPath));

// Test backend
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    message: "JARVIS backend is running!",
    version: "3.0.0"
  });
});

// Basic search endpoint
app.get("/api/search", async (req, res) => {
  const query = req.query.q;

  if (!query) {
    return res.status(400).json({
      error: "Please enter a question."
    });
  }

  try {
    const url =
      "https://api.duckduckgo.com/?q=" +
      encodeURIComponent(query) +
      "&format=json&no_html=1";

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Search service unavailable");
    }

    const data = await response.json();

    const results = [];

    if (data.AbstractText) {
      results.push({
        title: data.Heading || "Search result",
        url: data.AbstractURL || "",
        snippet: data.AbstractText
      });
    }

    for (const item of data.RelatedTopics || []) {
      if (item.Text && item.FirstURL) {
        results.push({
          title: item.Text.slice(0, 100),
          url: item.FirstURL,
          snippet: item.Text
        });
      }

      if (results.length >= 8) break;
    }

    res.json({
      success: true,
      query,
      results
    });

  } catch (error) {
    console.error("Search error:", error.message);

    res.status(500).json({
      success: false,
      error: "JARVIS could not search the internet."
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log("--------------------------------");
  console.log("       J.A.R.V.I.S. AI");
  console.log("--------------------------------");
  console.log(`Website: http://localhost:${PORT}`);
  console.log("Backend: Running");
});
