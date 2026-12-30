
/* =========================================
   JARVIS AI 4.0
   Bilingual Personal Assistant
   No OpenAI API required
========================================= */

const $ = (id) => document.getElementById(id);

let chats = [];
let activeChatId = null;
let settings = {
  assistantName: "JARVIS",
  language: "en",
  continuousVoice: false
};

let recognition = null;
let isListening = false;
let speakingUtterance = null;

/* =========================================
   STORAGE
========================================= */

function saveChats() {
  localStorage.setItem("jarvis_chats", JSON.stringify(chats));
}

function saveSettingsStorage() {
  localStorage.setItem("jarvis_settings", JSON.stringify(settings));
}

function loadData() {
  try {
    chats = JSON.parse(localStorage.getItem("jarvis_chats")) || [];
    settings = {
      ...settings,
      ...(JSON.parse(localStorage.getItem("jarvis_settings")) || {})
    };
  } catch (error) {
    chats = [];
  }

  const savedTheme = localStorage.getItem("jarvis_theme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark-theme");
  }

  $("language").value = settings.language;
  $("defaultLanguage").value = settings.language;
  $("assistantName").value = settings.assistantName;
  $("continuousVoice").checked = settings.continuousVoice;

  if (chats.length > 0) {
    activeChatId = chats[0].id;
    renderHistory();
    renderChat();
  } else {
    newChat();
  }
}

/* =========================================
   CHAT MANAGEMENT
========================================= */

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
  const message = settings.language === "hi"
    ? "क्या आप सभी चैट हटाना चाहते हैं?"
    : "Are you sure you want to delete all chat history?";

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

    button.className =
      "history-item" +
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

function addChat(role, text, results = []) {
  const chat = getActiveChat();
  if (!chat) return;

  const message = {
    role,
    text,
    results,
    time: Date.now()
  };

  chat.messages.push(message);

  if (role === "user" && chat.title === "New conversation") {
    chat.title = text.slice(0, 35);
    if (text.length > 35) chat.title += "...";
  }

  saveChats();
  renderHistory();
  displayMessage(message, true);
}

function displayMessage(message, scroll = true) {
  const container = $("chat");
  const bubble = document.createElement("div");

  bubble.className =
    "chat-message " +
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
      speak(message.text);
    };

    bubble.appendChild(speakButton);
  }

  if (Array.isArray(message.results)) {
    message.results.slice(0, 5).forEach(result => {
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
        description.textContent = result.snippet || result.source || "";

        card.appendChild(title);
        card.appendChild(description);
        bubble.appendChild(card);
      } catch (error) {
        // Ignore invalid URLs.
      }
    });
  }

  container.appendChild(bubble);

  if (scroll) {
    container.scrollTop = container.scrollHeight;
  }
}

/* =========================================
   LANGUAGE
========================================= */

function changeLanguage(language) {
  settings.language = language;
  $("language").value = language;
  $("defaultLanguage").value = language;
  saveSettingsStorage();

  $("command").placeholder =
    language === "hi"
      ? "JARVIS से कुछ पूछें..."
      : "Chat with JARVIS...";

  $("greeting").textContent =
    language === "hi"
      ? "आपकी सेवा में, सर।"
      : "AT YOUR SERVICE, SIR.";
}

$("language").addEventListener("change", event => {
  changeLanguage(event.target.value);
});

/* =========================================
   NAVIGATION
========================================= */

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
    document.body.classList.contains("dark-theme")
      ? "dark"
      : "light"
  );
}

/* =========================================
   SETTINGS
========================================= */

function saveSettings() {
  settings.assistantName =
    $("assistantName").value.trim() || "JARVIS";

  settings.language = $("defaultLanguage").value;
  settings.continuousVoice = $("continuousVoice").checked;

  $("language").value = settings.language;

  saveSettingsStorage();
  changeLanguage(settings.language);

  alert(
    settings.language === "hi"
      ? "सेटिंग्स सेव हो गई हैं!"
      : "Settings saved successfully!"
  );
}

/* =========================================
   DASHBOARD
========================================= */

function updateDashboard() {
  const now = new Date();

  $("dashboardTime").textContent =
    now.toLocaleTimeString(settings.language === "hi" ? "hi-IN" : "en-IN");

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

/* =========================================
   VOICE OUTPUT
========================================= */

function speak(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech is not supported in this browser.");
    return;
  }

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang =
    settings.language === "hi" ? "hi-IN" : "en-IN";

  utterance.rate = 1;
  utterance.pitch = 1;

  speakingUtterance = utterance;

  utterance.onend = () => {
    speakingUtterance = null;
  };

  speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }

  speakingUtterance = null;
}

/* =========================================
   VOICE INPUT
========================================= */

function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert(
      "Voice input is not supported in this browser. Try Chrome."
    );
    return;
  }

  if (isListening && recognition) {
    recognition.stop();
    return;
  }

  recognition = new SpeechRecognition();

  recognition.lang =
    settings.language === "hi" ? "hi-IN" : "en-IN";

  recognition.continuous = settings.continuousVoice;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    $("voiceButton").textContent = "⏹";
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
    $("voiceButton").textContent = "🎙";
  };

  recognition.onend = () => {
    isListening = false;
    $("voiceButton").textContent = "🎙";

    if (settings.continuousVoice) {
      setTimeout(() => {
        if (settings.continuousVoice) {
          startVoice();
        }
      }, 500);
    }
  };

  recognition.start();
}

/* =========================================
   QUICK ACTIONS
========================================= */

function runQuick(action) {
  if (action === "weather") {
    $("command").value =
      settings.language === "hi"
        ? "आज का मौसम बताओ"
        : "What's the weather today?";

    sendCommand();
  }

  if (action === "time") {
    $("command").value =
      settings.language === "hi"
        ? "अभी कितना समय हुआ है?"
        : "What is the current time?";

    sendCommand();
  }

  if (action === "search") {
    $("command").value = "";

    $("command").placeholder =
      settings.language === "hi"
        ? "क्या खोजना चाहते हैं?"
        : "What would you like to search?";

    $("command").focus();
  }

  if (action === "news") {
    $("command").value =
      settings.language === "hi"
        ? "भारत की ताज़ा खबरें"
        : "Latest news in India";

    sendCommand();
  }
}

/* =========================================
   SEND MESSAGE
========================================= */

async function sendCommand() {
  const input = $("command");
  const text = input.value.trim();

  if (!text) return;

  input.value = "";

  showHome();

  addChat("user", text);

  $("sendButton").disabled = true;

  try {
    const answer = await getChatbotReply(text);

    if (answer && answer.results) {
      addChat("assistant", answer.text, answer.results);
    } else {
      addChat("assistant", answer || "I couldn't find an answer.");
    }
  } catch (error) {
    console.error("JARVIS error:", error);

    addChat(
      "assistant",
      settings.language === "hi"
        ? "क्षमा करें, अभी उत्तर प्राप्त करने में समस्या हुई। कृपया दोबारा प्रयास करें।"
        : "Sorry, something went wrong. Please try again."
    );
  } finally {
    $("sendButton").disabled = false;
    input.focus();
  }
}

$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendCommand();
  }
});

/* =========================================
   CHATBOT LOGIC
========================================= */

async function getChatbotReply(message) {
  const text = message.toLowerCase();

  const hindi = settings.language === "hi";

  if (/^(hi|hello|hey|नमस्ते|हेलो|हाय)\b?/i.test(text)) {
    return hindi
      ? "नमस्ते सर! मैं आपकी क्या सहायता कर सकता हूँ?"
      : "Hello! I am JARVIS. How can I help you today?";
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

  if (
    text.includes("how are you") ||
    text.includes("कैसे हो")
  ) {
    return hindi
      ? "मैं बिल्कुल ठीक हूँ सर! आपकी सहायता के लिए तैयार हूँ।"
      : "I am functioning perfectly, sir. Ready to assist you!";
  }

  if (
    text.includes("thank") ||
    text.includes("धन्यवाद") ||
    text.includes("शुक्रिया")
  ) {
    return hindi
      ? "आपका स्वागत है सर!"
      : "You're welcome! Always happy to help.";
  }

  if (
    text.includes("time") ||
    text.includes("समय") ||
    text.includes("date") ||
    text.includes("तारीख")
  ) {
    const now = new Date();

    return hindi
      ? `अभी समय ${now.toLocaleTimeString("hi-IN")} है और तारीख ${now.toLocaleDateString("hi-IN")} है।`
      : `The current time is ${now.toLocaleTimeString()} and today's date is ${now.toLocaleDateString()}.`;
  }

  if (
    text.includes("weather") ||
    text.includes("मौसम")
  ) {
    const cityMatch = message.match(
      /(?:in|at|for|में|का)\s+([\p{L}\s-]{2,40})$/iu
    );

    if (!cityMatch) {
      return hindi
        ? "किस शहर का मौसम जानना चाहते हैं? उदाहरण: Jaipur का मौसम"
        : "Which city's weather would you like? For example: Weather in Jaipur.";
    }

    return await getWeather(cityMatch[1].trim());
  }

  if (
    text.includes("latest news") ||
    text.includes("news") ||
    text.includes("समाचार") ||
    text.includes("खबर")
  ) {
    return await internetSearch(
      settings.language === "hi"
        ? "भारत की ताज़ा खबरें"
        : "Latest news India"
    );
  }

  if (
    text.includes("search") ||
    text.includes("find online") ||
    text.includes("खोजो") ||
    text.includes("सर्च")
  ) {
    const query = message
      .replace(/search|find online|खोजो|सर्च/gi, "")
      .trim();

    if (!query) {
      return hindi
        ? "कृपया बताएं कि क्या खोजना है।"
        : "What would you like me to search for?";
    }

    return await internetSearch(query);
  }

  if (
    text.includes("joke") ||
    text.includes("मजाक") ||
    text.includes("चुटकुला")
  ) {
    const jokes = hindi
      ? [
          "टीचर: बताओ सबसे तेज क्या चलता है? छात्र: छुट्टी की घंटी!",
          "कंप्यूटर डॉक्टर के पास क्यों गया? क्योंकि उसमें वायरस था!"
        ]
      : [
          "Why did the computer go to the doctor? It had a virus!",
          "Why was the math book sad? It had too many problems!"
        ];

    return jokes[Math.floor(Math.random() * jokes.length)];
  }

  return await internetSearch(message);
}

/* =========================================
   WEATHER
========================================= */

async function getWeather(city) {
  try {
    const response = await fetch(
      `/api/tools/weather?city=${encodeURIComponent(city)}`
    );

    if (!response.ok) {
      throw new Error("Weather service unavailable");
    }

    const data = await response.json();

    if (data.error) {
      return data.error;
    }

    return (
      `Weather information for ${city}:\n` +
      JSON.stringify(data, null, 2)
    );
  } catch (error) {
    console.error("Weather error:", error);

    return settings.language === "hi"
      ? "मौसम की जानकारी प्राप्त नहीं हो सकी। कृपया बाद में प्रयास करें।"
      : "I couldn't retrieve the weather right now. Please try again later.";
  }
}

/* =========================================
   INTERNET SEARCH
========================================= */

async function internetSearch(query) {
  try {
    const response = await fetch(
      `/api/search?q=${encodeURIComponent(query)}`
    );

    if (!response.ok) {
      throw new Error("Search service unavailable");
    }

    const data = await response.json();

    if (data.error) {
      return data.error;
    }

    const results = Array.isArray(data.results)
      ? data.results
      : [];

    const answer = data.answer ||
      (results.length
        ? results[0].snippet
        : "");

    if (!answer && results.length === 0) {
      return settings.language === "hi"
        ? "मुझे इस विषय पर कोई उपयोगी जानकारी नहीं मिली।"
        : "I couldn't find useful information about that topic.";
    }

    return {
      text: answer ||
        (settings.language === "hi"
          ? "यहाँ खोज परिणाम हैं:"
          : "Here are the search results:"),
      results
    };
  } catch (error) {
    console.error("Internet search error:", error);

    return settings.language === "hi"
      ? "इंटरनेट सर्च अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद प्रयास करें।"
      : "Internet search is temporarily unavailable. Please try again later.";
  }
}

/* =========================================
   START JARVIS
========================================= */

loadData();

setInterval(updateDashboard, 1000);

updateDashboard();
