"use strict";

/* JARVIS 7.2 - Live weather and news inside chat */

(function () {
  const previousGetReply = window.getReply;

  if (typeof previousGetReply !== "function") {
    console.error("JARVIS: Original chat handler was not found.");
    return;
  }

  function isHindi() {
    const language = document.getElementById("language");
    return language && language.value === "hi";
  }

  function weatherDescription(code) {
    const descriptions = {
      0: "Clear sky",
      1: "Mainly clear",
      2: "Partly cloudy",
      3: "Overcast",
      45: "Fog",
      48: "Depositing rime fog",
      51: "Light drizzle",
      53: "Moderate drizzle",
      55: "Heavy drizzle",
      61: "Slight rain",
      63: "Moderate rain",
      65: "Heavy rain",
      71: "Slight snowfall",
      73: "Moderate snowfall",
      75: "Heavy snowfall",
      80: "Rain showers",
      81: "Moderate rain showers",
      82: "Heavy rain showers",
      95: "Thunderstorm",
      96: "Thunderstorm with hail",
      99: "Heavy thunderstorm with hail"
    };

    return descriptions[code] || "Weather conditions unavailable";
  }

  function cleanWeatherCity(text) {
    let city = text
      .replace(/^(please\s+)?(tell me\s+)?(the\s+)?/i, "")
      .replace(/^(weather|forecast)\s*/i, "")
      .replace(/^(in|for|of)\s+/i, "")
      .replace(/^(today|now|right now)$/i, "")
      .replace(/^(मौसम)\s*/i, "")
      .replace(/^(का|की|में)\s*/i, "")
      .trim();

    if (/^(today|tomorrow|now|forecast)$/i.test(city)) {
      return "";
    }

    return city;
  }

  async function getWeather(city) {
    if (!city) {
      return isHindi()
        ? "किस शहर का मौसम देखना चाहते हैं? उदाहरण: मौसम जयपुर"
        : "Which city's weather would you like? Example: weather in Jaipur";
    }

    const response = await fetch(
      "/api/live/weather?city=" + encodeURIComponent(city)
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      return data.error || "Could not load weather.";
    }

    const current = data.current;
    const daily = data.daily;
    const location = data.location.name +
      (data.location.country ? ", " + data.location.country : "");

    const temp = Math.round(current.temperature_2m);
    const feels = Math.round(current.apparent_temperature);
    const humidity = current.relative_humidity_2m;
    const wind = current.wind_speed_10m;
    const condition = weatherDescription(current.weather_code);

    const lines = [];

    if (isHindi()) {
      lines.push("🌤️ मौसम रिपोर्ट: " + location);
      lines.push("");
      lines.push("🌡️ तापमान: " + temp + "°C");
      lines.push("🤗 महसूस हो रहा है: " + feels + "°C");
      lines.push("☁️ स्थिति: " + condition);
      lines.push("💧 नमी: " + humidity + "%");
      lines.push("💨 हवा: " + wind + " km/h");
      lines.push("");
      lines.push("📅 अगले दिनों का अनुमान:");
    } else {
      lines.push("🌤️ Weather report: " + location);
      lines.push("");
      lines.push("🌡️ Temperature: " + temp + "°C");
      lines.push("🤗 Feels like: " + feels + "°C");
      lines.push("☁️ Conditions: " + condition);
      lines.push("💧 Humidity: " + humidity + "%");
      lines.push("💨 Wind speed: " + wind + " km/h");
      lines.push("");
      lines.push("📅 Upcoming forecast:");
    }

    for (let i = 0; i < daily.time.length; i++) {
      const date = new Date(daily.time[i] + "T12:00:00");

      const day = date.toLocaleDateString(
        isHindi() ? "hi-IN" : "en-IN",
        { weekday: "long", day: "numeric", month: "short" }
      );

      const description = weatherDescription(daily.weather_code[i]);
      const high = Math.round(daily.temperature_2m_max[i]);
      const low = Math.round(daily.temperature_2m_min[i]);
      const rain = daily.precipitation_probability_max[i];

      lines.push(
        day + ": " + description +
        " | " + low + "°C - " + high + "°C" +
        " | Rain chance: " + rain + "%"
      );
    }

    lines.push("");
    lines.push("Source: Open-Meteo");

    return lines.join("\n");
  }

  function cleanNewsQuery(text) {
    let query = text
      .replace(/^(please\s+)?(tell me\s+)?/i, "")
      .replace(/\b(latest|breaking|top|headlines|news|today|show|give me|what is|the)\b/gi, "")
      .replace(/^(समाचार|खबरें|खबर|ताज़ा खबरें|आज की खबरें)\s*/i, "")
      .replace(/\b(about|on|of|for)\b/gi, "")
      .trim();

    return query || "India";
  }

  async function getNews(query) {
    const response = await fetch(
      "/api/live/news?q=" + encodeURIComponent(query)
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      return data.error || "Could not load news.";
    }

    if (!data.articles || !data.articles.length) {
      return isHindi()
        ? "इस विषय पर अभी कोई खबर नहीं मिली।"
        : "No news articles were found for this topic.";
    }

    const lines = [];

    lines.push(
      isHindi()
        ? "📰 ताज़ा खबरें: " + data.query
        : "📰 Latest news: " + data.query
    );

    lines.push("");

    data.articles.forEach((article, index) => {
      lines.push((index + 1) + ". " + article.title);

      if (article.source) {
        lines.push("   Source: " + article.source);
      }

      if (article.published) {
        const date = new Date(article.published);
        if (!Number.isNaN(date.getTime())) {
          lines.push(
            "   " + date.toLocaleString(
              isHindi() ? "hi-IN" : "en-IN"
            )
          );
        }
      }

      lines.push("   " + article.link);
      lines.push("");
    });

    lines.push("Source: Google News RSS");

    return lines.join("\n");
  }

  // Replace only the reply handler.
  // All existing local commands continue using the old handler.
  window.getReply = async function (text) {
    const message = String(text || "").trim();
    const lower = message.toLowerCase();

    const weatherMatch =
      lower.includes("weather") ||
      lower.includes("forecast") ||
      lower.includes("मौसम");

    const newsMatch =
      /\b(news|headlines|breaking news|latest news)\b/i.test(lower) ||
      /समाचार|ताज़ा खबर|आज की खबर|खबरें/i.test(message);

    try {
      if (weatherMatch) {
        const city = cleanWeatherCity(message);
        return await getWeather(city);
      }

      if (newsMatch) {
        const query = cleanNewsQuery(message);
        return await getNews(query);
      }

      return await previousGetReply(message);

    } catch (error) {
      console.error("JARVIS live data error:", error);

      return isHindi()
        ? "लाइव जानकारी प्राप्त नहीं हो सकी। कृपया थोड़ी देर बाद फिर कोशिश करें।"
        : "I couldn't retrieve live information. Please try again in a moment.";
    }
  };

  console.log("JARVIS 7.2 live data enabled.");
})();
