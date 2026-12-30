

const express = require("express");

const router = express.Router();

// Detect Hindi queries
function getWikipediaLanguage(query) {
    return /[\u0900-\u097F]/.test(query) ? "hi" : "en";
}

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

        const results = [];

        // Search Wikipedia in English or Hindi
        try {
            const language = getWikipediaLanguage(query);

            const wikiURL = new URL(
                `https://${language}.wikipedia.org/w/api.php`
            );

            wikiURL.search = new URLSearchParams({
                action: "query",
                list: "search",
                srsearch: query,
                srlimit: "5",
                format: "json"
            }).toString();

            const response = await fetch(wikiURL, {
                headers: {
                    "User-Agent": "JARVIS-AI/1.0"
                },
                signal: AbortSignal.timeout(8000)
            });

            if (response.ok) {
                const data = await response.json();

                for (const item of data.query?.search || []) {
                    results.push({
                        title: item.title,
                        url: `https://${language}.wikipedia.org/wiki/${encodeURIComponent(
                            item.title.replace(/ /g, "_")
                        )}`,
                        snippet: item.snippet
                            .replace(/<[^>]*>/g, ""),
                        source: "Wikipedia"
                    });
                }
            }
        } catch (wikiError) {
            console.error("Wikipedia Search Error:", wikiError.message);
        }

        // Direct full-web search options
        const encodedQuery = encodeURIComponent(query);

        results.push(
            {
                title: "Search on Google",
                url: `https://www.google.com/search?q=${encodedQuery}`,
                snippet: "Find websites, news, images and more.",
                source: "Google"
            },
            {
                title: "Search on Bing",
                url: `https://www.bing.com/search?q=${encodedQuery}`,
                snippet: "Explore more websites and web results.",
                source: "Bing"
            },
            {
                title: "Search on DuckDuckGo",
                url: `https://duckduckgo.com/?q=${encodedQuery}`,
                snippet: "Search the web with DuckDuckGo.",
                source: "DuckDuckGo"
            }
        );

        return res.json({
            success: true,
            query: query,
            results: results,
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
