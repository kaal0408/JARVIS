const express = require("express");
const router = express.Router();

async function fetchJSON(url, label = "Weather provider") {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "JARVIS-AI/7.2",
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(label + " returned HTTP " + response.status);
    }

    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(label + " request timed out after 12 seconds");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// WEATHER: city name -> coordinates -> current weather + forecast
router.get("/weather", async (req, res) => {
  try {
    const city = String(req.query.city || "").trim();

    if (!city || city.length > 100) {
      return res.status(400).json({
        success: false,
        error: "Please provide a valid city name."
      });
    }

    const geoURL = new URL(
      "https://geocoding-api.open-meteo.com/v1/search"
    );

    geoURL.search = new URLSearchParams({
      name: city,
      count: "1",
      language: "en",
      format: "json"
    });

    const geo = await fetchJSON(geoURL, "City lookup");

    if (!geo.results || !geo.results.length) {
      return res.status(404).json({
        success: false,
        error: "I could not find that city. Please check the spelling."
      });
    }

    const place = geo.results[0];

    const weatherURL = new URL(
      "https://api.open-meteo.com/v1/forecast"
    );

    weatherURL.search = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "precipitation",
        "weather_code",
        "wind_speed_10m"
      ].join(","),
      daily: [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min",
        "precipitation_probability_max"
      ].join(","),
      forecast_days: "3",
      timezone: "auto"
    });

    const weather = await fetchJSON(weatherURL, "Weather forecast");

    res.json({
      success: true,
      location: {
        name: place.name,
        country: place.country || ""
      },
      current: weather.current,
      daily: weather.daily,
      timezone: weather.timezone,
      source: "Open-Meteo"
    });

  } catch (error) {
    console.error("Weather error:", error.stack || error.message);
    res.status(502).json({
      success: false,
      error: "Weather service failed: " + error.message
    });
  }
});

// NEWS: Google News RSS -> JSON for the JARVIS chat
function decodeXML(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) =>
      String.fromCodePoint(Number(n))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16))
    )
    .trim();
}

function getXMLTag(xml, tag) {
  const match = xml.match(
    new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i")
  );
  return match ? decodeXML(match[1]) : "";
}

router.get("/news", async (req, res) => {
  try {
    const query = String(req.query.q || "India").trim().slice(0, 150);

    const newsURL = new URL(
      "https://news.google.com/rss/search"
    );

    newsURL.search = new URLSearchParams({
      q: query,
      hl: "en-IN",
      gl: "IN",
      ceid: "IN:en"
    });

    const response = await fetch(newsURL, {
      headers: {
        "User-Agent": "Mozilla/5.0 JARVIS-AI/7.2",
        "Accept": "application/rss+xml, application/xml, text/xml"
      },
      signal: AbortSignal.timeout(12000)
    });

    if (!response.ok) {
      throw new Error("News provider returned an error.");
    }

    const xml = await response.text();

    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
      .slice(0, 7)
      .map(match => {
        const item = match[1];

        return {
          title: getXMLTag(item, "title"),
          link: getXMLTag(item, "link"),
          published: getXMLTag(item, "pubDate"),
          source: getXMLTag(item, "source")
        };
      })
      .filter(item => item.title && item.link);

    res.json({
      success: true,
      query,
      total: items.length,
      articles: items,
      source: "Google News RSS"
    });

  } catch (error) {
    console.error("News error:", error.message);
    res.status(500).json({
      success: false,
      error: "News is temporarily unavailable. Please try again."
    });
  }
});

module.exports = router;
