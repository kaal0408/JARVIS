
const express = require("express");
const router = express.Router();

// Internet search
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

        const searchURL =
            "https://api.duckduckgo.com/?q=" +
            encodeURIComponent(query) +
            "&format=json&no_html=1";

        const response = await fetch(searchURL);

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

        function collectTopics(topics) {
            for (const item of topics || []) {
                if (results.length >= 8) return;

                if (item.Text && item.FirstURL) {
                    results.push({
                        title: item.Text.substring(0, 100),
                        url: item.FirstURL,
                        snippet: item.Text
                    });
                }

                if (item.Topics) {
                    collectTopics(item.Topics);
                }
            }
        }

        collectTopics(data.RelatedTopics);

        res.json({
            success: true,
            query: query,
            results: results
        });

    } catch (error) {
        console.error("JARVIS Search Error:", error);
        
        res.status(502).json({
            success: false,
            error: "Internet search is temporarily unavailable."
        });
    }
});

module.exports = router;
