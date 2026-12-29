
const express = require("express");
const router = express.Router();

// Weather API
router.get("/weather", async (req, res) => {
    try {
        const city = String(req.query.city || "").trim();

        if (!city) {
            return res.status(400).json({
                success: false,
                error: "Please provide a city name."
            });
        }

        // Find city coordinates using Open-Meteo
        const geoURL =
            "https://geocoding-api.open-meteo.com/v1/search?name=" +
            encodeURIComponent(city) +
            "&count=1&language=en&format=json";

        const geoResponse = await fetch(geoURL);

        if (!geoResponse.ok) {
            throw new Error("Location service unavailable");
        }

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            return res.status(404).json({
                success: false,
                error: "City not found."
            });
        }

        const location = geoData.results[0];

        // Get current weather
        const weatherURL =
            "https://api.open-meteo.com/v1/forecast?latitude=" +
            location.latitude +
            "&longitude=" +
            location.longitude +
            "&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code";

        const weatherResponse = await fetch(weatherURL);

        if (!weatherResponse.ok) {
            throw new Error("Weather service unavailable");
        }

        const weatherData = await weatherResponse.json();
        const current = weatherData.current;

        res.json({
            success: true,
            city: location.name,
            country: location.country,
            temperature: current.temperature_2m,
            feelsLike: current.apparent_temperature,
            humidity: current.relative_humidity_2m,
            windSpeed: current.wind_speed_10m,
            weatherCode: current.weather_code,
            unit: "°C"
        });

    } catch (error) {
        console.error("JARVIS Weather Error:", error.message);

        res.status(502).json({
            success: false,
            error: "Unable to retrieve weather information."
        });
    }
});

module.exports = router;
