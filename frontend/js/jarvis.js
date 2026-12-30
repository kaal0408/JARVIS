
const translations = {
  en: {
    greeting: "AT YOUR SERVICE, SIR.",
    description: "Your personal intelligent assistant.",
    placeholder: "Chat with JARVIS...",
    listening: "I'm listening, sir.",
    searching: "Searching the internet...",
    noResults: "No results found, sir.",
    searchError: "Internet search is unavailable, sir.",
    weatherError: "Weather service is unavailable, sir.",
    voiceError: "Voice recognition is unavailable in this browser.",
    hello: "Hello, sir! How may I assist you?",
    weather: "Please specify a city, sir.",
    speak: "🔊 Speak",
    stop: "⏹ Stop"
  },
  hi: {
    greeting: "मैं आपकी सेवा में हूँ, सर।",
    description: "आपका व्यक्तिगत डिजिटल असिस्टेंट।",
    placeholder: "JARVIS से बातचीत करें...",
    listening: "जी सर, मैं सुन रहा हूँ।",
    searching: "इंटरनेट पर खोज रहा हूँ...",
    noResults: "कोई परिणाम नहीं मिला, सर।",
    searchError: "इंटरनेट खोज उपलब्ध नहीं है, सर।",
    weatherError: "मौसम सेवा अभी उपलब्ध नहीं है, सर।",
    voiceError: "इस ब्राउज़र में वॉइस सुविधा उपलब्ध नहीं है।",
    hello: "नमस्ते सर! मैं आपकी क्या सहायता कर सकता हूँ?",
    weather: "कृपया शहर का नाम बताएं, सर।",
    speak: "🔊 सुनें",
    stop: "⏹ रोकें"
  }
};

const $ = id => document.getElementById(id);

let conversationHistory = [];
let lastTopic = "";
let activeSpeechButton = null;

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

function addChat(message) {
  const element = document.createElement("div");

  if (message.startsWith("YOU: ")) {
    element.className = "chat-item user-message";
    element.textContent = message.replace("YOU: ", "");
  } else if (message.startsWith("JARVIS: ")) {
    element.className = "chat-item jarvis-message";
    element.textContent = message.replace("JARVIS: ", "");
  } else {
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

// SPEAKER BUTTON FOR EACH JARVIS ANSWER
function addSpeakButton(element, message) {
  const button = document.createElement("button");

  button.type = "button";
  button.className = "jarvis-speak-button";
  button.textContent = translations[getLang()].speak;

  button.style.display = "block";
  button.style.marginTop = "10px";
  button.style.padding = "7px 12px";
  button.style.border = "1px solid #2475d0";
  button.style.borderRadius = "8px";
  button.style.background = "#ffffff";
  button.style.color = "#1769aa";
  button.style.cursor = "pointer";
  button.style.fontSize = "13px";

  button.addEventListener("click", () => {
    if (
      activeSpeechButton === button &&
      window.speechSynthesis.speaking
    ) {
      stopSpeaking();
    } else {
      speak(message, button);
    }
  });

  element.appendChild(button);
}

// NORMAL ANSWERS ARE SILENT
function respond(message) {
  const element = addChat("JARVIS: " + message);

  addSpeakButton(element, message);

  conversationHistory.push({
    role: "assistant",
    message: message
  });

  if (conversationHistory.length > 30) {
    conversationHistory.shift();
  }
}

// STOP SPEAKING
function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  if (activeSpeechButton) {
    activeSpeechButton.textContent =
      translations[getLang()].speak;

    activeSpeechButton = null;
  }
}

// SEND MESSAGE
function sendCommand() {
  const input = $("command");
  const command = input.value.trim();

  if (!command) return;

  input.value = "";

  addChat("YOU: " + command);

  conversationHistory.push({
    role: "user",
    message: command
  });

  if (conversationHistory.length > 30) {
    conversationHistory.shift();
  }

  const lower = command.toLowerCase();
  const lang = getLang();

  // Greetings
  const greetingPattern =
    /^(hi|hii|hiii|hello|hey|hi jarvis|hello jarvis|hey jarvis|नमस्ते|नमस्कार|हेलो|हाय)[\s!.?]*$/i;

  if (greetingPattern.test(command)) {
    lastTopic = "greeting";
    respond(translations[lang].hello);
    return;
  }

  // Normal conversation
  const reply = getChatbotReply(command);

  if (reply !== null) {
    respond(reply);
    return;
  }

  // Time
  if (
    lower.includes("time") ||
    command.includes("समय") ||
    command.includes("कितने बजे")
  ) {
    lastTopic = "time";

    const time = new Date().toLocaleTimeString(
      lang === "hi" ? "hi-IN" : "en-IN"
    );

    respond(
      lang === "hi"
        ? "अभी समय है " + time
        : "The current time is " + time
    );

    return;
  }

  // Date
  if (
    lower.includes("date") ||
    lower.includes("today") ||
    command.includes("तारीख") ||
    command.includes("आज कौन सा दिन")
  ) {
    lastTopic = "date";

    const date = new Date().toLocaleDateString(
      lang === "hi" ? "hi-IN" : "en-IN",
      {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      }
    );

    respond(
      lang === "hi"
        ? "आज की तारीख है " + date
        : "Today's date is " + date
    );

    return;
  }

  // Open YouTube
  if (
    lower.includes("open youtube") ||
    command.includes("यूट्यूब खोलो")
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
    command.includes("गूगल खोलो")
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
    command.includes("मौसम")
  ) {
    const city = extractCity(command);

    lastTopic = "weather";

    getWeather(city).then(respond);
    return;
  }

  // Internet search
  internetSearch(command);
}

// BASIC CONVERSATIONAL CHATBOT
function getChatbotReply(command) {
  const text = command.toLowerCase().trim();
  const lang = getLang();

  const contains = words =>
    words.some(word => text.includes(word));

  if (
    contains(["how are you", "how are u", "कैसे हो", "कैसा है"])
  ) {
    lastTopic = "mood";

    return lang === "hi"
      ? "मैं बिल्कुल ठीक हूँ, सर! आप कैसे हैं?"
      : "I'm functioning perfectly, sir! How are you doing?";
  }

  if (
    contains([
      "i am fine",
      "i'm fine",
      "i am good",
      "i'm good",
      "i am great"
    ])
  ) {
    return lang === "hi"
      ? "यह सुनकर अच्छा लगा, सर! आज मैं आपकी क्या सहायता करूँ?"
      : "That's wonderful to hear, sir! What would you like to talk about?";
  }

  if (
    contains([
      "what is your name",
      "who are you",
      "your name"
    ])
  ) {
    lastTopic = "identity";

    return lang === "hi"
      ? "मेरा नाम JARVIS है। मैं आपका व्यक्तिगत डिजिटल असिस्टेंट हूँ।"
      : "My name is JARVIS. I'm your personal digital assistant.";
  }

  if (
    contains([
      "who made you",
      "who created you",
      "who built you"
    ])
  ) {
    return lang === "hi"
      ? "मुझे आपके JARVIS प्रोजेक्ट के लिए बनाया गया है, सर।"
      : "I was created as part of your JARVIS project, sir.";
  }

  if (
    contains([
      "what can you do",
      "your features",
      "help me",
      "your abilities"
    ])
  ) {
    return lang === "hi"
      ? "मैं आपसे बातचीत कर सकता हूँ, इंटरनेट पर खोज सकता हूँ, मौसम बता सकता हूँ, समय और तारीख बता सकता हूँ तथा वेबसाइट खोल सकता हूँ।"
      : "I can chat with you, search the internet, check weather, tell you the time and date, and open websites.";
  }

  if (
    contains([
      "thank you",
      "thanks",
      "धन्यवाद",
      "शुक्रिया"
    ])
  ) {
    return lang === "hi"
      ? "आपका स्वागत है, सर! आपकी सहायता करके खुशी हुई।"
      : "You're very welcome, sir! Happy to help.";
  }

  if (
    contains(["good morning", "सुप्रभात"])
  ) {
    return lang === "hi"
      ? "सुप्रभात, सर! आपका दिन शानदार हो!"
      : "Good morning, sir! Have a wonderful day!";
  }

  if (
    contains(["good night", "शुभ रात्रि"])
  ) {
    return lang === "hi"
      ? "शुभ रात्रि, सर! आराम से सोइए।"
      : "Good night, sir! Sleep well.";
  }

  if (
    contains([
      "tell me a joke",
      "make me laugh",
      "joke",
      "चुटकुला"
    ])
  ) {
    return lang === "hi"
      ? "कंप्यूटर को ठंड क्यों लगती है? क्योंकि वह हमेशा Windows के पास रहता है!"
      : "Why did the computer go to the doctor? Because it caught a virus!";
  }

  if (
    contains([
      "i am sad",
      "i feel sad",
      "i am bored",
      "i'm bored"
    ])
  ) {
    return lang === "hi"
      ? "मुझे सुनकर दुख हुआ, सर। क्या आप बताना चाहेंगे कि क्या हुआ?"
      : "I'm sorry to hear that, sir. Would you like to tell me what's bothering you?";
  }

  if (
    contains(["i love you", "love you"])
  ) {
    return lang === "hi"
      ? "यह बहुत प्यारी बात है, सर! मैं आपकी सहायता के लिए हमेशा तैयार हूँ।"
      : "That's very kind of you, sir! I'm always here to help.";
  }

  if (
    contains(["what are you doing", "are you there"])
  ) {
    return lang === "hi"
      ? "मैं यहीं हूँ, सर! आपके अगले संदेश का इंतजार कर रहा हूँ।"
      : "I'm right here, sir! Waiting for your next message.";
  }

  if (
    contains([
      "tell me about yourself",
      "introduce yourself"
    ])
  ) {
    return lang === "hi"
      ? "मैं JARVIS हूँ, आपका डिजिटल असिस्टेंट। मैं बातचीत, इंटरनेट खोज और कई उपयोगी कार्यों में आपकी मदद कर सकता हूँ।"
      : "I'm JARVIS, your digital assistant. I can help with conversations, internet searches and useful everyday tasks.";
  }

  // Follow-up conversation
  if (
    contains(["you", "और तुम", "और आप"]) &&
    lastTopic === "mood"
  ) {
    return lang === "hi"
      ? "मैं भी अच्छा हूँ, सर! आपसे बातचीत करके खुशी हुई।"
      : "I'm doing well too, sir! Thanks for asking.";
  }

  return null;
}

// EXTRACT CITY
function extractCity(command) {
  const match = command.match(
    /(?:weather\s+(?:in|of)?\s*|मौसम\s*(?:का|में|की)?\s*)(.+)/i
  );

  return match ? match[1].trim() : "Jaipur";
}

// SMART INTERNET SEARCH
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

    if (
      !Array.isArray(data.results) ||
      data.results.length === 0
    ) {
      respond(translations[lang].noResults);
      return;
    }

    // Validate search result URLs
    const results = data.results.filter(item => {
      try {
        const url = new URL(item.url);

        return ["https:", "http:"].includes(url.protocol);
      } catch {
        return false;
      }
    });

    if (results.length === 0) {
      respond(translations[lang].noResults);
      return;
    }

    // Search answer heading
    addChat(
      lang === "hi"
        ? "JARVIS: सर, खोज का संक्षिप्त उत्तर:"
        : "JARVIS: Sir, here's a quick answer:"
    );

    // Use backend answer first
    const firstSnippet = results.find(
      item =>
        typeof item.snippet === "string" &&
        item.snippet.trim().length > 20
    );

    const answer =
      typeof data.answer === "string" && data.answer.trim()
        ? data.answer.trim()
        : firstSnippet?.snippet?.trim() || "";

    const answerText = answer
      ? answer.slice(0, 600)
      : (
          lang === "hi"
            ? "मुझे कुछ संबंधित स्रोत मिले हैं। अधिक जानकारी के लिए नीचे दिए गए लिंक खोलें।"
            : "I found some relevant sources. Open the links below for more information."
        );

    const answerBox = document.createElement("div");
    answerBox.className = "chat-item jarvis-message";

    const answerContent = document.createElement("div");
    answerContent.textContent = answerText;

    answerBox.appendChild(answerContent);

    // Speaker button for search answer
    addSpeakButton(answerBox, answerText);

    $("chat").appendChild(answerBox);

    // Sources heading
    addChat(
      lang === "hi"
        ? "JARVIS: संबंधित स्रोत:"
        : "JARVIS: Sources:"
    );

    // Search result cards
    results.slice(0, 8).forEach(item => {
      const url = new URL(item.url);

      const card = document.createElement("div");
      card.className = "chat-item search-result";

      const link = document.createElement("a");
      link.textContent = item.title || "Search result";
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const description = document.createElement("p");
      const snippet = item.snippet || "";

      description.textContent =
        snippet.length > 160
          ? snippet.slice(0, 160) + "..."
          : snippet;

      card.append(link, description);
      $("chat").appendChild(card);
    });

  } catch (error) {
    loading.textContent = translations[lang].searchError;
    console.error("JARVIS Search Error:", error);
  }
}

// WEATHER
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

// VOICE INPUT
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

  recognition.lang =
    lang === "hi" ? "hi-IN" : "en-US";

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

// VOICE OUTPUT - ONLY WHEN USER CLICKS SPEAKER
function speak(message, button) {
  if (!("speechSynthesis" in window)) {
    button.textContent = "Voice unavailable";
    return;
  }

  // Stop previous speech first
  window.speechSynthesis.cancel();

  if (activeSpeechButton) {
    activeSpeechButton.textContent =
      translations[getLang()].speak;
  }

  activeSpeechButton = button;
  button.textContent = translations[getLang()].stop;

  const voice = new SpeechSynthesisUtterance(message);

  voice.lang =
    getLang() === "hi" ? "hi-IN" : "en-US";

  voice.rate = 0.95;
  voice.pitch = 0.9;

  voice.onend = () => {
    if (activeSpeechButton === button) {
      button.textContent =
        translations[getLang()].speak;

      activeSpeechButton = null;
    }
  };

  voice.onerror = () => {
    if (activeSpeechButton === button) {
      button.textContent =
        translations[getLang()].speak;

      activeSpeechButton = null;
    }
  };

  window.speechSynthesis.speak(voice);
}

// QUICK ACTIONS
function runQuick(action) {
  if (action === "time") {
    sendQuickMessage(
      getLang() === "hi"
        ? "समय बताओ"
        : "What is the time?"
    );
  }

  if (action === "weather") {
    sendQuickMessage(
      getLang() === "hi"
        ? "जयपुर का मौसम"
        : "Weather in Jaipur"
    );
  }

  if (action === "search") {
    $("command").focus();
  }
}

function sendQuickMessage(message) {
  $("command").value = message;
  sendCommand();
}

// EVENT LISTENERS
$("language").addEventListener(
  "change",
  changeLanguage
);

$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendCommand();
  }
});

// INITIALIZE
changeLanguage();

console.log(
  "JARVIS Smart Search Assistant initialized successfully."
);
