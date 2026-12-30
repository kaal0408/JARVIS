
/* =========================================
   JARVIS AI 5.0
   Bilingual assistant - No OpenAI API
========================================= */

const $ = id => document.getElementById(id);

let chats = [];
let activeChatId = null;
let recognition = null;
let isListening = false;
let speaking = false;
let settings = {
  assistantName: "JARVIS",
  language: "en",
  continuousVoice: false
};

const isHindi = () => settings.language === "hi";
const say = (en, hi) => isHindi() ? hi : en;

/* STORAGE */

function safeGet(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveChats() {
  try {
    localStorage.setItem("jarvis_chats", JSON.stringify(chats));
  } catch (error) {
    console.error("Chat storage error:", error);
  }
}

function saveSettingsStorage() {
  localStorage.setItem("jarvis_settings", JSON.stringify(settings));
}

function loadData() {
  chats = safeGet("jarvis_chats", []);
  settings = {
    ...settings,
    ...safeGet("jarvis_settings", {})
  };

  if (!Array.isArray(chats)) chats = [];

  if (localStorage.getItem("jarvis_theme") === "dark") {
    document.body.classList.add("dark-theme");
  }

  $("language").value = settings.language;
  $("defaultLanguage").value = settings.language;
  $("assistantName").value = settings.assistantName;
  $("continuousVoice").checked = settings.continuousVoice;

  if (chats.length) {
    activeChatId = chats[0].id;
    renderHistory();
    renderChat();
  } else {
    newChat();
  }

  changeLanguage(settings.language);
}

/* CHAT MANAGEMENT */

function createChat() {
  return {
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    title: "New conversation",
    messages: []
  };
}

function newChat() {
  const chat = createChat();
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
  renderHistory();
  renderChat();
  showHome();
}

function clearAllChats() {
  if (!confirm(say(
    "Delete all chat history?",
    "क्या आप सभी चैट हटाना चाहते हैं?"
  ))) return;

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

  $("chatCount").textContent = chats.length;
}

function addChat(role, text, results = []) {
  const chat = getActiveChat();
  if (!chat) return;

  const message = {
    role,
    text: String(text),
    results: Array.isArray(results) ? results : [],
    time: Date.now()
  };

  chat.messages.push(message);

  if (role === "user" && chat.title === "New conversation") {
    chat.title = text.slice(0, 35) +
      (text.length > 35 ? "..." : "");
  }

  saveChats();
  renderHistory();
  displayMessage(message);
}

function renderChat() {
  $("chat").innerHTML = "";

  const chat = getActiveChat();
  if (!chat) return;

  chat.messages.forEach(message => displayMessage(message, false));
  $("chat").scrollTop = $("chat").scrollHeight;
}

function displayMessage(message, scroll = true) {
  const container = $("chat");
  const bubble = document.createElement("div");

  bubble.className = "chat-message " +
    (message.role === "user" ? "user-message" : "assistant-message");

  const content = document.createElement("div");
  content.textContent = message.text;
  bubble.appendChild(content);

  if (message.role === "assistant") {
    const tools = document.createElement("div");
    tools.className = "message-tools";

    const speakButton = document.createElement("button");
    speakButton.className = "speak-button";
    speakButton.textContent = "🔊 Speak";
    speakButton.onclick = () => speak(message.text);

    const stopButton = document.createElement("button");
    stopButton.className = "stop-button";
    stopButton.textContent = "⏹ Stop";
    stopButton.onclick = stopSpeaking;

    tools.append(speakButton, stopButton);
    bubble.appendChild(tools);
  }

  (message.results || []).slice(0, 5).forEach(result => {
    if (!result.url) return;

    try {
      const url = new URL(result.url);
      if (!["http:", "https:"].includes(url.protocol)) return;

      const card = document.createElement("a");
      card.className = "source-card";
      card.href = url.href;
      card.target = "_blank";
      card.rel = "noopener noreferrer";

      const title = document.createElement("strong");
      title.textContent = result.title || "Open source";

      const description = document.createElement("small");
      description.textContent =
        result.snippet || result.source || "";

      card.append(title, description);
      bubble.appendChild(card);
    } catch {
      // Ignore invalid links.
    }
  });

  container.appendChild(bubble);

  if (scroll) container.scrollTop = container.scrollHeight;
}

/* LANGUAGE */

function changeLanguage(language) {
  settings.language = language;
  $("language").value = language;
  $("defaultLanguage").value = language;

  $("command").placeholder = say(
    "Message JARVIS...",
    "JARVIS से कुछ पूछें..."
  );

  $("greeting").textContent = say(
    "AT YOUR SERVICE.",
    "आपकी सेवा में।"
  );

  $("description").textContent = say(
    "Your personal digital assistant.",
    "आपका व्यक्तिगत डिजिटल सहायक।"
  );

  saveSettingsStorage();
}

$("language").addEventListener("change", event => {
  changeLanguage(event.target.value);
});

/* NAVIGATION */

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

function toggleTheme() {
  document.body.classList.toggle("dark-theme");

  localStorage.setItem(
    "jarvis_theme",
    document.body.classList.contains("dark-theme") ? "dark" : "light"
  );
}

/* SETTINGS */

function saveSettings() {
  settings.assistantName =
    $("assistantName").value.trim() || "JARVIS";

  settings.language = $("defaultLanguage").value;
  settings.continuousVoice = $("continuousVoice").checked;

  changeLanguage(settings.language);
  saveSettingsStorage();

  alert(say(
    "Settings saved successfully!",
    "सेटिंग्स सेव हो गई हैं!"
  ));
}

/* DASHBOARD */

function updateDashboard() {
  const now = new Date();

  $("dashboardTime").textContent =
    now.toLocaleTimeString(isHindi() ? "hi-IN" : "en-IN");

  $("dashboardDate").textContent =
    now.toLocaleDateString(isHindi() ? "hi-IN" : "en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });

  $("chatCount").textContent = chats.length;
}

/* EXPORT CHATS */

function exportChats() {
  const data = JSON.stringify(chats, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "jarvis-conversations.json";
  link.click();

  URL.revokeObjectURL(url);
}

/* VOICE OUTPUT - MANUAL ONLY */

function speak(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech is not supported in this browser.");
    return;
  }

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = isHindi() ? "hi-IN" : "en-IN";
  utterance.rate = 1;
  utterance.pitch = 1;

  speaking = true;
  utterance.onend = () => speaking = false;
  utterance.onerror = () => speaking = false;

  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  speaking = false;
}

/* VOICE INPUT */

function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported. Try Chrome.");
    return;
  }

  if (isListening && recognition) {
    recognition.stop();
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = isHindi() ? "hi-IN" : "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    $("voiceButton").textContent = "⏹";
    $("voiceButton").classList.add("listening");
  };

  recognition.onresult = event => {
    const transcript =
      event.results[event.results.length - 1][0].transcript;

    $("command").value = transcript;

    if (!settings.continuousVoice) {
      sendCommand();
    }
  };

  recognition.onerror = () => {
    isListening = false;
    resetVoiceButton();
  };

  recognition.onend = () => {
    isListening = false;
    resetVoiceButton();
  };

  try {
    recognition.start();
  } catch (error) {
    console.error("Voice error:", error);
  }
}

function resetVoiceButton() {
  $("voiceButton").textContent = "🎙";
  $("voiceButton").classList.remove("listening");
}

/* QUICK ACTIONS */

function runQuick(action) {
  const messages = {
    weather: say("Weather in Jaipur", "जयपुर का मौसम"),
    time: say("What is the current time and date?", "अभी समय और तारीख क्या है?"),
    search: "",
    news: say("Latest news in India", "भारत की ताज़ा खबरें")
  };

  $("command").value = messages[action] || "";
  $("command").focus();

  if (action !== "search") sendCommand();
}

/* SEND MESSAGE */

let requestRunning = false;

async function sendCommand() {
  if (requestRunning) return;

  const input = $("command");
  const message = input.value.trim();

  if (!message) return;

  input.value = "";
  showHome();

  addChat("user", message);

  requestRunning = true;
  $("sendButton").disabled = true;

  const loading = document.createElement("div");
  loading.className = "chat-message assistant-message";
  loading.textContent = say("JARVIS is thinking...", "JARVIS सोच रहा है...");
  loading.id = "jarvisLoading";
  $("chat").appendChild(loading);

  try {
    const answer = await getChatbotReply(message);

    const loader = $("jarvisLoading");
    if (loader) loader.remove();

    if (answer && typeof answer === "object") {
      addChat("assistant", answer.text || "", answer.results || []);
    } else {
      addChat("assistant", answer || say(
        "I couldn't find an answer.",
        "मुझे इसका उत्तर नहीं मिला।"
      ));
    }
  } catch (error) {
    console.error("JARVIS error:", error);

    const loader = $("jarvisLoading");
    if (loader) loader.remove();

    addChat("assistant", say(
      "Something went wrong. Please try again.",
      "कुछ समस्या हुई। कृपया दोबारा प्रयास करें।"
    ));
  } finally {
    requestRunning = false;
    $("sendButton").disabled = false;
    input.focus();
  }
}

$("command").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendCommand();
  }
});

/* CHAT INTELLIGENCE */

async function getChatbotReply(message) {
  const text = message.toLowerCase().trim();

  // Greetings
  if (/^(hi|hello|hey|नमस्ते|हेलो|हाय)[!. ]*$/i.test(text)) {
    return say(
      `Hello! I am ${settings.assistantName}. How can I help you?`,
      `नमस्ते! मैं ${settings.assistantName} हूँ। मैं आपकी क्या सहायता कर सकता हूँ?`
    );
  }

  // Identity
  if (
    text.includes("your name") ||
    text.includes("who are you") ||
    text.includes("तुम कौन") ||
    text.includes("नाम क्या")
  ) {
    return say(
      `My name is ${settings.assistantName}. I am your personal digital assistant.`,
      `मेरा नाम ${settings.assistantName} है। मैं आपका डिजिटल सहायक हूँ।`
    );
  }

  // Capabilities
  if (
    text.includes("what can you do") ||
    text.includes("your features") ||
    text.includes("क्या कर सकते")
  ) {
    return say(
      "I can answer built-in questions, tell the time and date, search the internet through your connected backend, check weather, remember chats on this device, and speak when you press Speak.",
      "मैं समय और तारीख बता सकता हूँ, आपके बैकएंड से इंटरनेट सर्च कर सकता हूँ, मौसम की जानकारी ले सकता हूँ, चैट सेव कर सकता हूँ और Speak बटन दबाने पर बोल सकता हूँ।"
    );
  }

  // Greeting / thanks
  if (text.includes("how are you") || text.includes("कैसे हो")) {
    return say(
      "I am working perfectly and ready to help!",
      "मैं बिल्कुल ठीक हूँ और आपकी सहायता के लिए तैयार हूँ!"
    );
  }

  if (
    text.includes("thank") ||
    text.includes("धन्यवाद") ||
    text.includes("शुक्रिया")
  ) {
    return say("You're welcome!", "आपका स्वागत है!");
  }

  // Time and date
  if (
    text.includes("time") ||
    text.includes("समय") ||
    text.includes("date") ||
    text.includes("तारीख")
  ) {
    const now = new Date();

    return say(
      `The current time is ${now.toLocaleTimeString("en-IN")} and today's date is ${now.toLocaleDateString("en-IN", { dateStyle: "full" })}.`,
      `अभी समय ${now.toLocaleTimeString("hi-IN")} है और आज की तारीख ${now.toLocaleDateString("hi-IN", { dateStyle: "full" })} है।`
    );
  }

  // Weather
  if (text.includes("weather") || text.includes("मौसम")) {
    const match = message.match(
      /(?:in|at|for|में|का)\s+([\p{L}\s-]{2,40})$/iu
    );

    if (!match) {
      return say(
        "Which city's weather would you like? Example: Weather in Jaipur.",
        "किस शहर का मौसम जानना चाहते हैं? उदाहरण: Jaipur का मौसम।"
      );
    }

    return await getWeather(match[1].trim());
  }

  // News
  if (
    text.includes("news") ||
    text.includes("समाचार") ||
    text.includes("खबर")
  ) {
    return await internetSearch(
      isHindi() ? "भारत की ताज़ा खबरें" : "Latest news in India"
    );
  }

  // Explicit search
  if (
    text.startsWith("search ") ||
    text.startsWith("find ") ||
    text.startsWith("सर्च ") ||
    text.startsWith("खोजो ")
  ) {
    const query = message.replace(
      /^(search|find|सर्च|खोजो)\s*/i, ""
    ).trim();

    if (!query) {
      return say(
        "What would you like me to search for?",
        "आप क्या खोजना चाहते हैं?"
      );
    }

    return await internetSearch(query);
  }

  // Jokes
  if (
    text.includes("joke") ||
    text.includes("चुटकुला") ||
    text.includes("मजाक")
  ) {
    const jokes = isHindi()
      ? [
          "कंप्यूटर डॉक्टर के पास क्यों गया? क्योंकि उसमें वायरस था!",
          "टीचर: सबसे तेज क्या चलता है? छात्र: छुट्टी की घंटी!"
        ]
      : [
          "Why did the computer go to the doctor? It had a virus!",
          "Why was the math book sad? It had too many problems!"
        ];

    return jokes[Math.floor(Math.random() * jokes.length)];
  }

  // Simple offline fallback
  if (
    text.includes("what is") ||
    text.includes("who is") ||
    text.includes("explain") ||
    text.includes("क्या है") ||
    text.includes("कौन है")
  ) {
    return await internetSearch(message);
  }

  // Default: use connected search backend
  return await internetSearch(message);
}

/* WEATHER API */

async function getWeather(city) {
  try {
    const response = await fetch(
      `/api/tools/weather?city=${encodeURIComponent(city)}`
    );

    if (!response.ok) throw new Error("Weather service unavailable");

    const data = await response.json();

    if (data.error) return data.error;

    if (typeof data === "string") return data;

    const lines = Object.entries(data)
      .filter(([key, value]) => value !== null && value !== undefined)
      .map(([key, value]) => {
        const label = key.replace(/([A-Z])/g, " $1");
        return `${label}: ${value}`;
      });

    return `${say("Weather information", "मौसम की जानकारी")} — ${city}\n\n${lines.join("\n")}`;
  } catch (error) {
    console.error("Weather error:", error);

    return say(
      "Weather service is unavailable right now. Please try again later.",
      "मौसम की जानकारी अभी उपलब्ध नहीं है। कृपया बाद में प्रयास करें।"
    );
  }
}

/* INTERNET SEARCH API */

async function internetSearch(query) {
  try {
    const response = await fetch(
      `/api/search?q=${encodeURIComponent(query)}`
    );

    if (!response.ok) throw new Error("Search service unavailable");

    const data = await response.json();

    if (data.error) return data.error;

    const results = Array.isArray(data.results)
      ? data.results
      : [];

    const answer = data.answer ||
      (results.length ? results[0].snippet : "");

    if (!answer && results.length === 0) {
      return say(
        "I couldn't find useful information. Try another search.",
        "मुझे उपयोगी जानकारी नहीं मिली। कृपया कुछ और खोजें।"
      );
    }

    return {
      text: answer || say(
        "Here are the search results:",
        "यहाँ आपके खोज परिणाम हैं:"
      ),
      results
    };
  } catch (error) {
    console.error("Internet search error:", error);

    return say(
      "Internet search is unavailable. Please check that your backend is running and try again.",
      "इंटरनेट सर्च उपलब्ध नहीं है। कृपया बैकएंड की जाँच करके दोबारा प्रयास करें।"
    );
  }
}

/* START */

document.addEventListener("DOMContentLoaded", () => {
  loadData();
  updateDashboard();
  setInterval(updateDashboard, 1000);
});
