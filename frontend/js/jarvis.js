
const translations = {
  en: {
    greeting: "AT YOUR SERVICE, SIR.",
    description: "Your personal intelligent assistant.",
    placeholder: "Ask JARVIS anything...",
    listening: "I'm listening, sir.",
    searching: "Searching the internet...",
    ready: "System ready, sir."
  },
  hi: {
    greeting: "मैं आपकी सेवा में हूँ, सर।",
    description: "आपका व्यक्तिगत डिजिटल असिस्टेंट।",
    placeholder: "JARVIS से कुछ भी पूछें...",
    listening: "जी सर, मैं सुन रहा हूँ।",
    searching: "इंटरनेट पर खोज रहा हूँ...",
    ready: "सिस्टम तैयार है, सर।"
  }
};

const $ = id => document.getElementById(id);

function changeLanguage() {
  const lang = $("language").value;
  $("greeting").textContent = translations[lang].greeting;
  $("description").textContent = translations[lang].description;
  $("command").placeholder = translations[lang].placeholder;
  document.documentElement.lang = lang;
}

function addChat(text, type = "assistant") {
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
  addChat("YOU: " + command, "user");

  const lower = command.toLowerCase();

  if (
    lower.includes("hello") ||
    lower.includes("hi jarvis") ||
    lower.includes("नमस्ते")
  ) {
    respond(
      $("language").value === "hi"
        ? "नमस्ते सर। मैं आपकी क्या सहायता कर सकता हूँ?"
        : "Hello, sir. How may I assist you?"
    );
    return;
  }

  if (
    lower.includes("time") ||
    lower.includes("समय")
  ) {
    respond(new Date().toLocaleTimeString());
    return;
  }

  if (
    lower.includes("open youtube") ||
    lower.includes("यूट्यूब खोलो")
  ) {
    respond("Opening YouTube, sir.");
    window.open("https://www.youtube.com/", "_blank");
    return;
  }

  if (
    lower.includes("open google") ||
    lower.includes("गूगल खोलो")
  ) {
    respond("Opening Google, sir.");
    window.open("https://www.google.com/", "_blank");
    return;
  }

  if (
    lower.includes("weather") ||
    lower.includes("मौसम")
  ) {
    const city = "Jaipur";
    const data = await getWeather(city);
    respond(data);
    return;
  }

  await internetSearch(command);
}

function respond(text) {
  addChat("JARVIS: " + text);
  speak(text);
}

async function internetSearch(query) {
  const loading = addChat(
    translations[$("language").value].searching
  );

  try {
    const lang = $("language").value;

    const response = await fetch(
      "/api/search?q=" +
      encodeURIComponent(query) +
      "&lang=" + lang
    );

    const data = await response.json();

    if (!response.ok) throw new Error(data.error);

    loading.remove();

    if (!data.results.length) {
      respond(
        lang === "hi"
          ? "कोई परिणाम नहीं मिला, सर।"
          : "No results found, sir."
      );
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
      link.textContent = item.title;
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const desc = document.createElement("p");
      desc.textContent = item.snippet || "";

      card.append(link, desc);
      $("chat").appendChild(card);
    });

  } catch (error) {
    loading.textContent = "Search unavailable: " + error.message;
  }
}

async function getWeather(city) {
  try {
    const response = await fetch(
      "/api/tools/weather?city=" +
      encodeURIComponent(city)
    );

    const data = await response.json();

    if (!response.ok) throw new Error(data.error);

    return `Weather in ${data.city}: ${data.current.temperature_2m}°C. Humidity: ${data.current.relative_humidity_2m}%.`;

  } catch {
    return "Weather service is currently unavailable.";
  }
}

function startVoice() {
  const Speech =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!Speech) {
    respond("Voice recognition is not supported in this browser.");
    return;
  }

  const recognition = new Speech();

  recognition.lang =
    $("language").value === "hi"
      ? "hi-IN"
      : "en-US";

  recognition.onresult = event => {
    $("command").value =
      event.results[0][0].transcript;

    sendCommand();
  };

  recognition.start();
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const voice = new SpeechSynthesisUtterance(text);

  voice.lang =
    $("language").value === "hi"
      ? "hi-IN"
      : "en-US";

  voice.rate = 0.95;

  speechSynthesis.speak(voice);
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

$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") sendCommand();
});

changeLanguage();
