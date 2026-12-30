
const translations = {
  en: {
    greeting: "AT YOUR SERVICE, SIR.",
    description: "Your personal intelligent assistant.",
    placeholder: "Ask JARVIS anything...",
    listening: "I'm listening, sir.",
    searching: "Searching the internet...",
    noResults: "No results found, sir.",
    searchError: "Internet search is unavailable, sir.",
    weatherError: "Weather service is unavailable, sir.",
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

  $("greeting").textContent = translations[lang].greeting;
  $("description").textContent = translations[lang].description;
  $("command").placeholder = translations[lang].placeholder;

  document.documentElement.lang = lang;
}

// CHAT MESSAGE SYSTEM
function addChat(message) {
  const element = document.createElement("div");

  if (message.startsWith("YOU: ")) {
    element.className = "chat-item user-message";
    element.textContent = message.replace("YOU: ", "");
  } 
  else if (message.startsWith("JARVIS: ")) {
    element.className = "chat-item jarvis-message";
    element.textContent = message.replace("JARVIS: ", "");
  } 
  else {
    element.className = "chat-item";
    element.textContent = message;
  }

  $("chat").appendChild(element);

  element.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });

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

  // Greetings
  const greetingPattern =
    /^(hi|hii|hiii|hello|hey|hi jarvis|hello jarvis|hey jarvis|नमस्ते|नमस्कार|हेलो|हाय)[\s!.?]*$/i;

  if (greetingPattern.test(command)) {
    respond(translations[lang].hello);
    return;
  }

  // Time
  if (lower.includes("time") || command.includes("समय")) {
    respond(new Date().toLocaleTimeString(
      lang === "hi" ? "hi-IN" : "en-IN"
    ));
    return;
  }

  // Open websites
  if (lower.includes("open youtube") || command.includes("यूट्यूब खोलो")) {
    respond(lang === "hi" ? "यूट्यूब खोल रहा हूँ, सर।" : "Opening YouTube, sir.");
    window.open("https://www.youtube.com/", "_blank");
    return;
  }

  if (lower.includes("open google") || command.includes("गूगल खोलो")) {
    respond(lang === "hi" ? "गूगल खोल रहा हूँ, सर।" : "Opening Google, sir.");
    window.open("https://www.google.com/", "_blank");
    return;
  }

  // Weather
  if (lower.includes("weather") || command.includes("मौसम")) {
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

function respond(message) {
  addChat("JARVIS: " + message);
  speak(message);
}

async function internetSearch(query) {
  const lang = getLang();
  const loading = addChat(translations[lang].searching);

  try {
    const response = await fetch(
      "/api/search?q=" + encodeURIComponent(query)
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
        ? "JARVIS: सर, मुझे ये इंटरनेट परिणाम मिले हैं:"
        : "JARVIS: Sir, I found these internet results:"
    );

    data.results.forEach(item => {
      try {
        const url = new URL(item.url);

        if (!["https:", "http:"].includes(url.protocol)) return;

        const card = document.createElement("div");
        card.className = "chat-item search-result";

        const link = document.createElement("a");
        link.textContent = item.title || "Search result";
        link.href = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const description = document.createElement("p");
        description.textContent = item.snippet || "";

        card.append(link, description);
        $("chat").appendChild(card);

      } catch (error) {
        console.error("Invalid search result:", error);
      }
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
      "/api/tools/weather?city=" + encodeURIComponent(city)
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
    $("command").value = event.results[0][0].transcript;
    sendCommand();
  };

  recognition.onerror = error => {
    console.error("Voice error:", error.error);
  };

  recognition.start();
}

function speak(message) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const voice = new SpeechSynthesisUtterance(message);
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

// Event listeners
$("language").addEventListener("change", changeLanguage);

$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendCommand();
  }
});

// Initialize
changeLanguage();

console.log("JARVIS AI initialized successfully.");
