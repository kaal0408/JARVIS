const express = require("express");

const router = express.Router();

// GET /api/search?q=your-question
router.get("/search", async (req, res) => {
  const query = String(req.query.q || "").trim();

  if (!query) {
    return res.status(400).json({
      success: false,
      error: "Please enter a question."
    });
  }

  if (query.length > 500) {
    return res.status(400).json({
      success: false,
      error: "Question is too long."
    });
  }

  try {
    const searchUrl =
      "https://api.duckduckgo.com/?q=" +
      encodeURIComponent(query) +
      "&format=json&no_html=1";

    const response = await fetch(searchUrl);

    if (!response.ok) {
      throw new Error("Search provider returned an error.");
    }

    const data = await response.json();
    const results = [];

    if (data.AbstractText) {
      results.push({
        title: data.Heading || "Overview",
        url: data.AbstractURL || "",
        snippet: data.AbstractText
      });
    }

    function addTopics(topics) {
      for (const item of topics || []) {
        if (results.length >= 8) break;

        if (item.Text && item.FirstURL) {
          results.push({
            title: item.Text.slice(0, 100),
            url: item.FirstURL,
            snippet: item.Text
          });
        }

        if (item.Topics) addTopics(item.Topics);
      }
    }

    addTopics(data.RelatedTopics);

    res.json({
      success: true,
      query,
      results
    });

  } catch (error) {
    console.error("JARVIS search error:", error.message);

    res.status(502).json({
      success: false,
      error: "Internet search is temporarily unavailable."
    });
  }
});

module.exports = router;
