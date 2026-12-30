
const express = require("express");

const router = express.Router();

// Detect Hindi or English
function getWikipediaLanguage(query) {
  return /[\u0900-\u097F]/.test(query) ? "hi" : "en";
}

// Make summaries short and readable
function shortenText(text, limit = 420) {
  if (!text) return "";

  const clean = text.replace(/\s+/g, " ").trim();

  if (clean.length <= limit) return clean;

  const shortened = clean.slice(0, limit);
  const lastSentence = shortened.lastIndexOf(".");

  return lastSentence > 180
    ? shortened.slice(0, lastSentence + 1)
    : shortened.trim() + "...";
}

// INTERNET SEARCH
router.get("/search", async (req, res) => {
  try {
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

    const language = getWikipediaLanguage(query);

    // Search Wikipedia
    const searchURL = new URL(
      `https://${language}.wikipedia.org/w/api.php`
    );

    searchURL.search = new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: query,
      srlimit: "3",
      format: "json"
    }).toString();

    const searchResponse = await fetch(searchURL, {
      headers: {
        "User-Agent": "JARVIS-AI/2.0"
      },
      signal: AbortSignal.timeout(10000)
    });

    if (!searchResponse.ok) {
      throw new Error("Wikipedia search failed");
    }

    const searchData = await searchResponse.json();
    const articles = searchData.query?.search || [];

    // Get proper article summaries
    const results = await Promise.all(
      articles.slice(0, 3).map(async article => {
        const title = article.title;

        try {
          const summaryURL =
            `https://${language}.wikipedia.org/api/rest_v1/page/summary/` +
            encodeURIComponent(title.replace(/ /g, "_"));

          const summaryResponse = await fetch(summaryURL, {
            headers: {
              "User-Agent": "JARVIS-AI/2.0"
            },
            signal: AbortSignal.timeout(8000)
          });

          if (summaryResponse.ok) {
            const summaryData = await summaryResponse.json();

            return {
              title: summaryData.title || title,
              url:
                summaryData.content_urls?.desktop?.page ||
                `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
              snippet: shortenText(summaryData.extract),
              source: "Wikipedia"
            };
          }
        } catch (error) {
          console.log("Summary unavailable:", title);
        }

        // Fallback to search excerpt
        return {
          title,
          url: `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
          snippet: shortenText(
            article.snippet.replace(/<[^>]*>/g, "")
          ),
          source: "Wikipedia"
        };
      })
    );

    return res.json({
      success: true,
      query,
      answer: results[0]?.snippet || "",
      results,
      total: results.length
    });

  } catch (error) {
    console.error("JARVIS Search Error:", error);

    return res.status(500).json({
      success: false,
      error: "Internet search is temporarily unavailable."
    });
  }
});

module.exports = router;
