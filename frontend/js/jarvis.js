/* ============================================
   JARVIS AI 4.0 - STABLE EDITION
   Compatible with your current index.html
   English + Hindi | Search | Weather | Voice
   Chat History | Dashboard | Settings | Themes
============================================ */

"use strict";

const $ = id => document.getElementById(id);

let chats = [];
let activeChatId = null;
let recognition = null;
let isListening = false;
let isSpeaking = false;

let settings = {
  assistantName: "JARVIS",
  language: "en",
  continuousVoice: false
};

/* ============================================
   STORAGE
============================================ */

function loadData() {
  try {
    chats = JSON.parse(localStorage.getItem("jarvis_chats") || "[]");

    settings = {
      ...settings,
      ...JSON.parse(localStorage.getItem("jarvis_settings") || "{}")
    };
  } catch (error) {
    chats = [];
  }

  if (localStorage.getItem("jarvis_theme") === "dark") {
    document.body.classList.add("dark-theme");
  }

  $("language").value = settings.language;
  $("defaultLanguage").value = settings.language;
  $("assistantName").value = settings.assistantName;
  $("continuousVoice").checked = settings.continuousVoice;

  updateThemeButton();
  changeLanguage();

  if (chats.length) {
    activeChatId = chats[0].id;
    renderHistory();
    renderChat();
  } else {
    newChat();
  }
}

function saveChats() {
  localStorage.setItem("jarvis_chats", JSON.stringify(chats));
}

function saveSettingsStorage() {
  localStorage.setItem("jarvis_settings", JSON.stringify(settings));
}

/* ============================================
   CHAT MANAGEMENT
============================================ */

function newChat() {
  stopSpeaking();

  const chat = {
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    title: "New conversation",
    messages: []
  };

  chats.unshift(chat);
  activeChatId = chat.id;

  saveChats();
  renderHistory();
  renderChat();
  showHome();

  $("command").focus();
}

function getActiveChat() {
  return chats.find(chat => chat.id === activeChatId);
}

function openChat(id) {
  activeChatId = id;
  stopSpeaking();
  renderHistory();
  renderChat();
  showHome();
}

function clearAllChats() {
  const message = settings.language === "hi"
    ? "क्या आप सभी चैट हटाना चाहते हैं?"
    : "Are you sure you want to delete all chats?";

  if (!confirm(message)) return;

  chats = [];
  saveChats();
  newChat();
}

function renderHistory() {
  const list = $("historyList");
  list.innerHTML = "";

  chats.forEach(chat => {
    const button = document.createElement("button");

    button.className = "history-item" +
      (chat.id === activeChatId ? " active" : "");

    button.textContent = chat.title || "New conversation";
    button.onclick = () => openChat(chat.id);

    list.appendChild(button);
  });
}

function renderChat() {
  const container = $("chat");
  container.innerHTML = "";

  const chat = getActiveChat();
  if (!chat) return;

  chat.messages.forEach(message => {
    displayMessage(message, false);
  });

  container.scrollTop = container.scrollHeight;
}

function addChat(role, message, results = []) {
  const chat = getActiveChat();
  if (!chat) return;

  const item = {
    role,
    text: message,
    results,
    time: Date.now()
  };

  chat.messages.push(item);

  if (role === "user" && chat.title === "New conversation") {
    chat.title = message.slice(0, 35);
    if (message.length > 35) chat.title += "...";
  }

  saveChats();
  renderHistory();
  displayMessage(item);
}

function displayMessage(message, scroll = true) {
  const container = $("chat");

  const bubble = document.createElement("div");

  bubble.className = "chat-message " +
    (message.role === "user"
      ? "user-message"
      : "assistant-message");

  const content = document.createElement("div");
  content.textContent = message.text;

  bubble.appendChild(content);

  if (message.role === "assistant") {
    const speakButton = document.createElement("button");

    speakButton.className = "speak-button";
    speakButton.textContent = "🔊 Speak";

    speakButton.onclick = () => {
      if (isSpeaking) {
        stopSpeaking();
        speakButton.textContent = "🔊 Speak";
      } else {
        stopSpeaking();
        speak(message.text);
        speakButton.textContent = "⏹ Stop";

        const utterance = window.speechSynthesis;
        const check = setInterval(() => {
          if (!utterance.speaking) {
            speakButton.textContent = "🔊 Speak";
            clearInterval(check);
          }
        }, 300);
      }
    };

    bubble.appendChild(speakButton);
  }

  if (Array.isArray(message.results)) {
    message.results.slice(0, 5).forEach(result => {
      try {
        const url = new URL(result.url);

        if (!["https:", "http:"].includes(url.protocol)) return;

        const card = document.createElement("a");
        card.className = "source-card";
        card.href = url.href;
        card.target = "_blank";
        card.rel = "noopener noreferrer";

        const title = document.createElement("strong");
        title.textContent = result.title || "Search result";

        const description = document.createElement("small");
        description.textContent = result.snippet || "";

        card.append(title, description);
        bubble.appendChild(card);
      } catch (error) {
        console.warn("Invalid search result", error);
      }
    });
  }

  container.appendChild(bubble);

  if (scroll) {
    container.scrollTop = container.scrollHeight;
  }
}

/* ============================================
   LANGUAGE
============================================ */

function changeLanguage() {
  settings.language = $("language").value;

  const hindi = settings.language === "hi";

  $("greeting").textContent = hindi
    ? "मैं आपकी सेवा में हूँ, सर।"
    : "AT YOUR SERVICE, SIR.";

  $("description").textContent = hindi
    ? "आपका व्यक्तिगत डिजिटल असिस्टेंट।"
    : "Your personal intelligent assistant.";

  $("command").placeholder = hindi
    ? "JARVIS से कुछ भी पूछें..."
    : "Chat with JARVIS...";

  document.documentElement.lang = settings.language;

  saveSettingsStorage();
}

/* ============================================
   NAVIGATION
============================================ */

function showHome() {
  $("homeSection").hidden = false;
  $("dashboardSection").hidden = true;
  $("settingsSection").hidden = true;
}

function showDashboard() {
  $("homeSection").hidden = true;
  $("dashboardSection").hidden = false;
  $("settingsSection").hidden = true;

  updateDashboard();
}

function showSettings() {
  $("homeSection").hidden = true;
  $("dashboardSection").hidden = true;
  $("settingsSection").hidden = false;
}

/* ============================================
   THEME
============================================ */

function toggleTheme() {
  document.body.classList.toggle("dark-theme");

  const theme = document.body.classList.contains("dark-theme")
    ? "dark"
    : "light";

  localStorage.setItem("jarvis_theme", theme);

  updateThemeButton();
}

function updateThemeButton() {
  const button = $("themeButton");

  if (!button) return;

  button.textContent =
    document.body.classList.contains("dark-theme")
      ? "☀ Light"
      : "◐ Dark";
}

/* ============================================
   SETTINGS
============================================ */

function saveSettings() {
  settings.assistantName =
    $("assistantName").value.trim() || "JARVIS";

  settings.language = $("defaultLanguage").value;
  settings.continuousVoice = $("continuousVoice").checked;

  $("language").value = settings.language;

  changeLanguage();
  saveSettingsStorage();

  alert(
    settings.language === "hi"
      ? "सेटिंग्स सेव हो गई हैं!"
      : "Settings saved successfully!"
  );
}

/* ============================================
   DASHBOARD
============================================ */

function updateDashboard() {
  const now = new Date();

  $("dashboardTime").textContent =
    now.toLocaleTimeString(
      settings.language === "hi" ? "hi-IN" : "en-IN"
    );

  $("dashboardDate").textContent =
    now.toLocaleDateString(
      settings.language === "hi" ? "hi-IN" : "en-IN",
      {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      }
    );
}

/* ============================================
   SPEAKER - MANUAL ONLY
============================================ */

function speak(message) {
  if (!window.speechSynthesis) {
    alert("Speech is not supported in this browser.");
    return;
  }

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(message);

  utterance.lang =
    settings.language === "hi" ? "hi-IN" : "en-IN";

  utterance.rate = 1;
  utterance.pitch = 1;

  utterance.onstart = () => {
    isSpeaking = true;
  };

  utterance.onend = () => {
    isSpeaking = false;
  };

  utterance.onerror = () => {
    isSpeaking = false;
  };

  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }

  isSpeaking = false;
}

/* ============================================
   VOICE INPUT
============================================ */

function startVoice() {
  const Speech =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!Speech) {
    alert("Please use Chrome for voice recognition.");
    return;
  }

  if (isListening && recognition) {
    settings.continuousVoice = false;
    recognition.stop();
    return;
  }

  recognition = new Speech();

  recognition.lang =
    settings.language === "hi" ? "hi-IN" : "en-IN";

  recognition.continuous = settings.continuousVoice;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    $("voiceButton").textContent = "⏹";
  };

  recognition.onresult = event => {
    const result =
      event.results[event.results.length - 1][0].transcript;

    $("command").value = result;

    if (!settings.continuousVoice) {
      sendCommand();
    }
  };

  recognition.onerror = error => {
    console.error("Voice error:", error.error);
  };

  recognition.onend = () => {
    isListening = false;
    $("voiceButton").textContent = "🎙";

    if (settings.continuousVoice) {
      setTimeout(() => {
        if (settings.continuousVoice && !isListening) {
          startVoice();
        }
      }, 800);
    }
  };

  recognition.start();
}

/* ============================================
   QUICK ACTIONS
============================================ */

function runQuick(action) {
  const hindi = settings.language === "hi";

  if (action === "time") {
    const now = new Date();

    addChat(
      "assistant",
      hindi
        ? "अभी समय " + now.toLocaleTimeString("hi-IN") +
          " है। तारीख " + now.toLocaleDateString("hi-IN")
        : "Current time: " + now.toLocaleTimeString() +
          ". Date: " + now.toLocaleDateString()
    );

    return;
  }

  if (action === "weather") {
    $("command").value = hindi
      ? "Jaipur का मौसम"
      : "Weather in Jaipur";

    sendCommand();
    return;
  }

  if (action === "search") {
    $("command").focus();
    return;
  }

  if (action === "news") {
    $("command").value = hindi
      ? "भारत की ताजा खबरें"
      : "Latest news in India";

    sendCommand();
  }
}

/* ============================================
   SEND MESSAGE
============================================ */

async function sendCommand() {
  const input = $("command");
  const button = $("sendButton");

  const message = input.value.trim();

  if (!message || button.disabled) return;

  stopSpeaking();

  input.value = "";
  button.disabled = true;

  showHome();
  addChat("user", message);

  try {
    const result = await getChatbotReply(message);

    if (typeof result === "object" && result !== null) {
      addChat(
        "assistant",
        result.text,
        result.results || []
      );
    } else {
      addChat("assistant", String(result));
    }

  } catch (error) {
    console.error("JARVIS error:", error);

    addChat(
      "assistant",
      settings.language === "hi"
        ? "क्षमा करें, अभी कुछ समस्या हुई। कृपया दोबारा प्रयास करें।"
        : "Sorry, something went wrong. Please try again."
    );

  } finally {
    button.disabled = false;
    input.focus();
  }
}

/* ============================================
   CHATBOT
============================================ */

async function getChatbotReply(message) {
  const text = message.toLowerCase().trim();
  const hindi = settings.language === "hi";

  if (/^(hi|hello|hey|hii|नमस्ते|नमस्कार|हेलो|हाय)(\s|!|\.|$)/i.test(text)) {
    return hindi
      ? "नमस्ते सर! मैं आपकी क्या सहायता कर सकता हूँ?"
      : "Hello, sir! How may I assist you?";
  }

  if (
    text.includes("your name") ||
    text.includes("who are you") ||
    text.includes("तुम कौन") ||
    text.includes("नाम क्या")
  ) {
    return hindi
      ? `मेरा नाम ${settings.assistantName} है। मैं आपका व्यक्तिगत डिजिटल सहायक हूँ।`
      : `My name is ${settings.assistantName}. I am your personal digital assistant.`;
  }

  if (text.includes("how are you") || text.includes("कैसे हो")) {
    return hindi
      ? "मैं बिल्कुल ठीक हूँ सर! आपकी सहायता के लिए तैयार हूँ।"
      : "I'm doing great, sir! Ready to assist you.";
  }

  if (
    text.includes("thank") ||
    text.includes("धन्यवाद") ||
    text.includes("शुक्रिया")
  ) {
    return hindi ? "आपका स्वागत है सर!" : "You're welcome, sir!";
  }

  if (
    text.includes("joke") ||
    text.includes("चुटकुला") ||
    text.includes("मजाक")
  ) {
    const jokes = hindi
      ? [
          "कंप्यूटर को ठंड क्यों लगती है? क्योंकि वह हमेशा Windows के पास रहता है!",
          "टीचर: सबसे तेज क्या चलता है? छात्र: छुट्टी की घंटी!"
        ]
      : [
          "Why did the computer go to the doctor? Because it had a virus!",
          "Why was the math book sad? Because it had too many problems!"
        ];

    return jokes[Math.floor(Math.random() * jokes.length)];
  }

  if (
    text.includes("time") ||
    text.includes("समय") ||
    text.includes("कितने बजे")
  ) {
    return new Date().toLocaleTimeString(
      hindi ? "hi-IN" : "en-IN"
    );
  }

  if (
    text.includes("date") ||
    text.includes("today") ||
    text.includes("तारीख")
  ) {
    return new Date().toLocaleDateString(
      hindi ? "hi-IN" : "en-IN",
      { dateStyle: "full" }
    );
  }

  if (
    text.includes("open youtube") ||
    text.includes("यूट्यूब खोलो")
  ) {
    window.open("https://www.youtube.com/", "_blank");
    return hindi ? "यूट्यूब खोल रहा हूँ।" : "Opening YouTube.";
  }

  if (
    text.includes("open google") ||
    text.includes("गूगल खोलो")
  ) {
    window.open("https://www.google.com/", "_blank");
    return hindi ? "गूगल खोल रहा हूँ।" : "Opening Google.";
  }

  if (
    text.includes("weather") ||
    text.includes("मौसम")
  ) {
    const city = extractCity(message);

    if (!city) {
      return hindi
        ? "कृपया शहर का नाम बताएं।"
        : "Please specify a city.";
    }

    return await getWeather(city);
  }

  return await internetSearch(message);
}

/* ============================================
   CITY EXTRACTION
============================================ */

function extractCity(message) {
  const match = message.match(
    /(?:weather\s+(?:in|at|of)?\s*|मौसम\s*(?:का|में|की)?\s*)(.+)/i
  );

  return match ? match[1].trim() : "Jaipur";
}

/* ============================================
   INTERNET SEARCH
============================================ */

async function internetSearch(query) {
  const hindi = settings.language === "hi";

  try {
    const response = await fetch(
      "/api/search?q=" + encodeURIComponent(query)
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Search failed");
    }

    const results = Array.isArray(data.results)
      ? data.results.filter(item => {
          try {
            return ["https:", "http:"].includes(
              new URL(item.url).protocol
            );
          } catch {
            return false;
          }
        })
      : [];

    if (!results.length && !data.answer) {
      return hindi
        ? "कोई उपयोगी परिणाम नहीं मिला।"
        : "No useful search results found.";
    }

    const bestResult = results.find(
      item => item.snippet && item.snippet.trim().length > 20
    );

    return {
      text: data.answer ||
        bestResult?.snippet ||
        (hindi
          ? "यहाँ आपके खोज परिणाम हैं:"
          : "Here are your search results:"),
      results
    };

  } catch (error) {
    console.error("Search error:", error);

    return hindi
      ? "इंटरनेट सर्च अभी उपलब्ध नहीं है।"
      : "Internet search is currently unavailable.";
  }
}

/* ============================================
   WEATHER
============================================ */

async function getWeather(city) {
  const hindi = settings.language === "hi";

  try {
    const response = await fetch(
      "/api/tools/weather?city=" + encodeURIComponent(city)
    );

    const data = await response.json();

    if (!response.ok || data.error) {
      throw new Error(data.error || "Weather unavailable");
    }

    if (
      data.temperature === undefined ||
      data.city === undefined
    ) {
      return JSON.stringify(data, null, 2);
    }

    return hindi
      ? `${data.city} का तापमान ${data.temperature}°C है। महसूस होने वाला तापमान ${data.feelsLike}°C है। नमी ${data.humidity}% है।`
      : `Weather in ${data.city}: Temperature ${data.temperature}°C, feels like ${data.feelsLike}°C, humidity ${data.humidity}%.`;

  } catch (error) {
    console.error("Weather error:", error);

    return hindi
      ? "मौसम सेवा अभी उपलब्ध नहीं है।"
      : "Weather service is currently unavailable.";
  }
}

/* ============================================
   EVENT LISTENERS
============================================ */

$("language").addEventListener("change", changeLanguage);

$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    sendCommand();
  }
});

/* ============================================
   START JARVIS
============================================ */

loadData();

updateDashboard();

setInterval(updateDashboard, 1000);

console.log("JARVIS 4.0 successfully initialized.");
