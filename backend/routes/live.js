const express = require("express");
const router = express.Router();

// Keep successful weather responses for 10 minutes to reduce provider calls.
const weatherCache = new Map();
const WEATHER_CACHE_MS = 10 * 60 * 1000;
const newsCache = new Map();
const NEWS_CACHE_MS = 5 * 60 * 1000;

function wttrCode(description) {
  const d = String(description || "").toLowerCase();
  if (/thunder|storm/.test(d)) return 95;
  if (/snow|sleet|ice/.test(d)) return 71;
  if (/fog|mist/.test(d)) return 45;
  if (/drizzle/.test(d)) return 51;
  if (/rain|shower/.test(d)) return 61;
  if (/overcast/.test(d)) return 3;
  if (/cloud/.test(d)) return 2;
  if (/sun|clear/.test(d)) return 0;
  return 3;
}

async function fetchWttrWeather(city) {
  const url = "https://wttr.in/" + encodeURIComponent(city) + "?format=j1";
  const data = await fetchJSON(url, "Fallback weather provider");
  const current = data.current_condition?.[0];
  const days = data.weather || [];

  if (!current) throw new Error("Fallback provider returned no current conditions.");

  return {
    success: true,
    location: { name: data.nearest_area?.[0]?.areaName?.[0]?.value || city,
      country: data.nearest_area?.[0]?.country?.[0]?.value || "" },
    current: {
      temperature_2m: Number(current.temp_C),
      apparent_temperature: Number(current.FeelsLikeC),
      relative_humidity_2m: Number(current.humidity),
      wind_speed_10m: Number(current.windspeedKmph),
      weather_code: wttrCode(current.weatherDesc?.[0]?.value)
    },
    daily: {
      time: days.slice(0, 3).map(day => day.date),
      weather_code: days.slice(0, 3).map(day => wttrCode(day.hourly?.[4]?.weatherDesc?.[0]?.value)),
      temperature_2m_min: days.slice(0, 3).map(day => Number(day.mintempC)),
      temperature_2m_max: days.slice(0, 3).map(day => Number(day.maxtempC)),
      precipitation_probability_max: days.slice(0, 3).map(day =>
        Math.max(0, ...((day.hourly || []).map(hour => Number(hour.chanceofrain || 0)))))
    },
    source: "wttr.in (fallback)"
  };
}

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
  const city = String(req.query.city || "").trim();

  if (!city || city.length > 100) {
    return res.status(400).json({
      success: false,
      error: "Please provide a valid city name."
    });
  }

  const cacheKey = city.toLowerCase();
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < WEATHER_CACHE_MS) {
    return res.json({ ...cached.data, cached: true });
  }

  try {
    const geoURL = new URL("https://geocoding-api.open-meteo.com/v1/search");
    const hindiCityAliases = {
      "भोपाल": "Bhopal", "जयपुर": "Jaipur", "दिल्ली": "Delhi",
      "नई दिल्ली": "New Delhi", "मुंबई": "Mumbai", "बंबई": "Mumbai",
      "पुणे": "Pune", "नागपुर": "Nagpur", "इंदौर": "Indore",
      "लखनऊ": "Lucknow", "कानपुर": "Kanpur", "वाराणसी": "Varanasi",
      "बनारस": "Varanasi", "पटना": "Patna", "रांची": "Ranchi",
      "कोलकाता": "Kolkata", "चेन्नई": "Chennai", "बेंगलुरु": "Bengaluru",
      "बैंगलोर": "Bengaluru", "हैदराबाद": "Hyderabad", "अहमदाबाद": "Ahmedabad",
      "सूरत": "Surat", "जोधपुर": "Jodhpur", "उदयपुर": "Udaipur",
      "अजमेर": "Ajmer", "कोटा": "Kota", "ग्वालियर": "Gwalior",
      "जबलपुर": "Jabalpur"
    };
    const lookupCity = hindiCityAliases[city] || city;

    geoURL.search = new URLSearchParams({
      name: lookupCity, count: "1", language: "en", format: "json"
    });
    const geo = await fetchJSON(geoURL, "City lookup");

    if (!geo.results || !geo.results.length) {
      return res.status(404).json({
        success: false,
        error: "I could not find that city. Please check the spelling."
      });
    }

    const place = geo.results[0];
    const weatherURL = new URL("https://api.open-meteo.com/v1/forecast");
    weatherURL.search = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
      forecast_days: "3",
      timezone: "auto"
    });

    const weather = await fetchJSON(weatherURL, "Weather forecast");
    const result = {
      success: true,
      location: { name: place.name, country: place.country || "" },
      current: weather.current,
      daily: weather.daily,
      timezone: weather.timezone,
      source: "Open-Meteo"
    };

    weatherCache.set(cacheKey, { savedAt: Date.now(), data: result });
    if (weatherCache.size > 100) weatherCache.delete(weatherCache.keys().next().value);
    return res.json(result);
  } catch (primaryError) {
    console.error("Open-Meteo weather error:", primaryError.message);

    try {
      const fallback = await fetchWttrWeather(city);
      weatherCache.set(cacheKey, { savedAt: Date.now(), data: fallback });
      if (weatherCache.size > 100) weatherCache.delete(weatherCache.keys().next().value);
      return res.json(fallback);
    } catch (fallbackError) {
      console.error("Fallback weather error:", fallbackError.message);
      return res.status(502).json({
        success: false,
        error: "Weather providers are temporarily unavailable. Open-Meteo: " +
          primaryError.message + ". Fallback: " + fallbackError.message
      });
    }
  }
});

// NEWS: Google News RSS -> JSON for the JARVIS chat
function decodeXML(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    // Decode entities before removing markup, so escaped HTML tags are removed too.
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
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function getXMLTag(xml, tag) {
  const match = xml.match(
    new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i")
  );
  return match ? decodeXML(match[1]) : "";
}

router.get("/news", async (req, res) => {
  const query = String(req.query.q || "India").trim().slice(0, 150) || "India";
  const hindi = /[\u0900-\u097F]/.test(query);
  const cacheKey = (hindi ? "hi:" : "en:") + query.toLowerCase();
  const cached = newsCache.get(cacheKey);

  if (cached && Date.now() - cached.savedAt < NEWS_CACHE_MS) {
    return res.json({ ...cached.data, cached: true });
  }

  const feeds = [
    {
      name: "Google News",
      url: (() => {
        const url = new URL("https://news.google.com/rss/search");
        url.search = new URLSearchParams({
          q: query,
          hl: hindi ? "hi-IN" : "en-IN",
          gl: "IN",
          ceid: hindi ? "IN:hi" : "IN:en"
        });
        return url;
      })()
    },
    {
      name: "Bing News",
      url: (() => {
        const url = new URL("https://www.bing.com/news/search");
        url.search = new URLSearchParams({ q: query, format: "rss" });
        return url;
      })()
    }
  ];

  let lastError = null;

  for (const feed of feeds) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(feed.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; JARVIS-AI/8.0)",
          "Accept": "application/rss+xml, application/xml, text/xml"
        },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(feed.name + " returned HTTP " + response.status);
      }

      const xml = await response.text();
      const articles = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
        .slice(0, 8)
        .map(match => {
          const item = match[1];
          return {
            title: getXMLTag(item, "title"),
            link: getXMLTag(item, "link"),
            published: getXMLTag(item, "pubDate"),
            source: getXMLTag(item, "source") || getXMLTag(item, "News:Source"),
            summary: getXMLTag(item, "description").slice(0, 320)
          };
        })
        .filter(item => item.title && /^https?:\/\//i.test(item.link));

      if (!articles.length) {
        throw new Error(feed.name + " returned no readable articles");
      }

      const result = {
        success: true,
        query,
        total: articles.length,
        articles,
        source: feed.name + " RSS",
        language: hindi ? "hi" : "en"
      };

      newsCache.set(cacheKey, { savedAt: Date.now(), data: result });
      if (newsCache.size > 100) newsCache.delete(newsCache.keys().next().value);
      return res.json(result);
    } catch (error) {
      lastError = error;
      console.error("News provider failed (" + feed.name + "):", error.message);
    } finally {
      clearTimeout(timeout);
    }
  }

  if (cached) {
    return res.json({ ...cached.data, cached: true, stale: true });
  }

  console.error("All news providers failed:", lastError?.message || "Unknown error");
  return res.status(502).json({
    success: false,
    error: "News is temporarily unavailable from the news providers. Please try again."
  });
});

module.exports = router;
