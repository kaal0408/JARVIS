
const translations = {
  en: {
    greeting: "AT YOUR SERVICE, SIR.",
    description: "Your personal intelligent assistant.",
    placeholder: "Ask JARVIS anything...",
    listening: "I'm listening, sir.",
    searching: "Searching the internet...",
    ready: "System ready, sir.",
    noResults: "No results found, sir.",
    searchError: "Internet search is unavailable, sir.",
    weatherError: "Weather service is currently unavailable, sir.",
    voiceError: "Voice recognition is unavailable in this browser.",
    hello: "Hello, sir. How may I assist you?",
    weather: "Please specify a city, sir."
  },
  hi: {
    greeting: "मैं आपकी सेवा में हूँ, सर।",
    description: "आपका व्यक्तिगत डिजिटल असिस्टेंट।",
    placeholder: "JARVIS से कुछ भी पूछें...",
    listening: "जी सर, मैं सुन रहा हूँ।",
    searching: "इंटरनेट पर खोज रहा हूँ...",
    ready: "सिस्टम तैयार है, सर।",
    noResults: "कोई परिणाम नहीं मिला, सर।",
    searchError: "इंटरनेट खोज उपलब्ध नहीं है, सर।",
    weatherError: "मौसम सेवा अभी उपलब्ध नहीं है, सर।",
    voiceError: "इस ब्राउज़र में वॉइस सुविधा उपलब्ध नहीं है।",
    hello: "नमस्ते सर। मैं आपकी क्या सहायता कर सकता हूँ?",
    weather: "कृपया शहर का नाम बताएं, सर।"
  }
};

const $ = id => document.getElementById(id);

function getLang() {
  return $("language")?.value || "en";
}

function changeLanguage() {
  const lang = getLang();

  if ($("greeting")) {
    $("greeting").textContent = translations[lang].greeting;
  }

  if ($("description")) {
    $("description").textContent = translations[lang].description;
  }

  if ($("command")) {
    $("command").placeholder = translations[lang].placeholder;
  }

  document.documentElement.lang = lang;
}

function addChat(text) {
  const element = document.createElement("div");
  element.className = "chat-item";
  element.textContent = text;

  $("chat").appendChild(element);
  element.scrollIntoView({ behavior: "smooth" });

  return element;
}

async function sendCommand() {
  const input = $("command");
  const command = input.value.trim();

  if (!command) return;

  input.value = "";

  addChat("YOU: " + command);

  const lower = command.toLowerCase();
  const lang = getLang();

  // Greeting
  if (
    lower.includes("hello") ||
    lower.includes("hi jarvis") ||
    lower.includes("नमस्ते")
  ) {
    respond(translations[lang].hello);
    return;
  }

  // Time
  if (
    lower.includes("time") ||
    lower.includes("समय")
  ) {
    respond(
      new Date().toLocaleTimeString(
        lang === "hi" ? "hi-IN" : "en-IN"
      )
    );
    return;
  }

  // Open YouTube
  if (
    lower.includes("open youtube") ||
    lower.includes("यूट्यूब खोलो")
  ) {
    respond(
      lang === "hi"
        ? "यूट्यूब खोल रहा हूँ, सर।"
        : "Opening YouTube, sir."
    );

    window.open("https://www.youtube.com/", "_blank");
    return;
  }

  // Open Google
  if (
    lower.includes("open google") ||
    lower.includes("गूगल खोलो")
  ) {
    respond(
      lang === "hi"
        ? "गूगल खोल रहा हूँ, सर।"
        : "Opening Google, sir."
    );

    window.open("https://www.google.com/", "_blank");
    return;
  }

  // Weather
  if (
    lower.includes("weather") ||
    lower.includes("मौसम")
  ) {
    const city = extractCity(command);

    if (!city) {
      respond(translations[lang].weather);
      return;
    }

    const result = await getWeather(city);
    respond(result);
    return;
  }

  // Internet search
  await internetSearch(command);
}

function extractCity(command) {
  const match = command.match(
    /(?:weather\s+(?:in|of)?\s*|मौसम\s*(?:का|में|की)?\s*)(.+)/i
  );

  return match ? match[1].trim() : "Jaipur";
}

function respond(text) {
  addChat("JARVIS: " + text);
  speak(text);
}

async function internetSearch(query) {
  const lang = getLang();

  const loading = addChat(
    translations[lang].searching
  );

  try {
    const response = await fetch(
      "/api/search?q=" +
      encodeURIComponent(query) +
      "&lang=" + lang
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Search failed");
    }

    loading.remove();

    if (!Array.isArray(data.results) || data.results.length === 0) {
      respond(translations[lang].noResults);
      return;
    }

    addChat(
      lang === "hi"
        ? "सर, मुझे ये इंटरनेट परिणाम मिले हैं:"
        : "Sir, I found these internet results:"
    );

    data.results.forEach(item => {
      const card = document.createElement("div");
      card.className = "chat-item";

      const link = document.createElement("a");

      link.textContent = item.title || "Search result";

      try {
        const url = new URL(item.url);

        if (url.protocol !== "https:" && url.protocol !== "http:") {
          return;
        }

        link.href = url.href;
      } catch {
        return;
      }

      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const desc = document.createElement("p");
      desc.textContent = item.snippet || "";

      card.append(link, desc);
      $("chat").appendChild(card);
    });

  } catch (error) {
    loading.textContent = translations[lang].searchError;
    console.error("JARVIS search error:", error);
  }
}

async function getWeather(city) {
  const lang = getLang();

  try {
    const response = await fetch(
      "/api/tools/weather?city=" +
      encodeURIComponent(city)
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Weather failed");
    }

    if (lang === "hi") {
      return `${data.city} का मौसम: तापमान ${data.temperature}°C है। महसूस होने वाला तापमान ${data.feelsLike}°C है। नमी ${data.humidity}% है। हवा की गति ${data.windSpeed} किमी/घंटा है।`;
    }

    return `Weather in ${data.city}: Temperature ${data.temperature}°C. Feels like ${data.feelsLike}°C. Humidity ${data.humidity}%. Wind speed ${data.windSpeed} km/h.`;

  } catch (error) {
    console.error("Weather error:", error);
    return translations[lang].weatherError;
  }
}

function startVoice() {
  const Speech =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  const lang = getLang();

  if (!Speech) {
    respond(translations[lang].voiceError);
    return;
  }

  const recognition = new Speech();

  recognition.lang = lang === "hi" ? "hi-IN" : "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    addChat(translations[lang].listening);
  };

  recognition.onresult = event => {
    $("command").value =
      event.results[0][0].transcript;

    sendCommand();
  };

  recognition.onerror = error => {
    console.error("Voice error:", error.error);
  };

  recognition.start();
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const voice = new SpeechSynthesisUtterance(text);

  voice.lang = getLang() === "hi" ? "hi-IN" : "en-US";
  voice.rate = 0.95;
  voice.pitch = 0.9;

  window.speechSynthesis.speak(voice);
}

function runQuick(action) {
  if (action === "time") {
    respond(new Date().toLocaleString());
  }

  if (action === "weather") {
    getWeather("Jaipur").then(respond);
  }

  if (action === "search") {
    $("command").focus();
  }
}

// Language selector
$("language").addEventListener("change", changeLanguage);

// Enter key
$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendCommand();
  }
});

// Initialize
changeLanguage();

console.log("JARVIS AI initialized successfully.");
