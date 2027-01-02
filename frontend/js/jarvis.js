/* =========================================
   JARVIS 7.2 - COMPLETE PERSONAL ASSISTANT
   Local productivity + live weather/news
   Requires backend routes:
   /api/live/weather?city=...
   /api/live/news?q=...
========================================= */

"use strict";

const $ = id => document.getElementById(id);

const STORE = {
  chats: "jarvis7_chats",
  tasks: "jarvis7_tasks",
  notes: "jarvis7_notes",
  reminders: "jarvis7_reminders",
  memories: "jarvis7_memories",
  settings: "jarvis7_settings",
  theme: "jarvis7_theme"
};

const DEFAULT_SETTINGS = {
  assistantName: "JARVIS",
  language: "en",
  continuousVoice: false,
  live2dModelUrl: "",
  live2dCoreUrl: "",
  live2dEnabled: true
};

let data = {
  chats: [],
  tasks: [],
  notes: [],
  reminders: [],
  memories: [],
  settings: { ...DEFAULT_SETTINGS },
  theme: "light"
};

let currentChatId = null;
let recognition = null;
let listening = false;
let voiceLoopEnabled = false;
let installPrompt = null;
let sending = false;
let pendingWeatherChart = false;

const makeId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function readStore(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn("Storage read error:", error);
    return fallback;
  }
}

function saveStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage error:", error);
    alert("JARVIS could not save data. Browser storage may be full.");
    return false;
  }
}

function persist(key) {
  return saveStore(STORE[key], data[key]);
}

function loadData() {
  data.chats = readStore(STORE.chats, []);
  data.tasks = readStore(STORE.tasks, []);
  data.notes = readStore(STORE.notes, []);
  data.reminders = readStore(STORE.reminders, []);
  data.memories = readStore(STORE.memories, []);
  data.settings = {
    ...DEFAULT_SETTINGS,
    ...readStore(STORE.settings, {})
  };
  data.theme = readStore(STORE.theme, "light");

  ["chats", "tasks", "notes", "reminders", "memories"].forEach(key => {
    if (!Array.isArray(data[key])) data[key] = [];
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// Reply in the language used in the latest user message.
let responseLanguage = null;

function currentLanguage() {
  return responseLanguage || $("language")?.value || data.settings.language || "en";
}

function answer(en, hi) {
  return currentLanguage() === "hi" ? hi : en;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

/* THEME AND NAVIGATION */

function applyTheme() {
  document.body.classList.toggle("dark", data.theme === "dark");
  if ($("darkTheme")) $("darkTheme").checked = data.theme === "dark";
  if ($("themeButton")) {
    $("themeButton").textContent = data.theme === "dark" ? "☀" : "☾";
  }
}

function toggleTheme() {
  data.theme = data.theme === "dark" ? "light" : "dark";
  saveStore(STORE.theme, data.theme);
  applyTheme();
}

function showPage(page) {
  const pages = {
    home: "homeSection",
    dashboard: "dashboardSection",
    tasks: "tasksSection",
    notes: "notesSection",
    reminders: "remindersSection",
    memory: "memorySection",
    settings: "settingsSection"
  };

  if (!pages[page]) page = "home";

  Object.entries(pages).forEach(([name, id]) => {
    const section = $(id);
    if (section) section.classList.toggle("active-page", name === page);
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const titles = {
    home: "JARVIS Assistant",
    dashboard: "Dashboard",
    tasks: "My Tasks",
    notes: "My Notes",
    reminders: "Reminders",
    memory: "My Memory",
    settings: "Settings"
  };

  if ($("pageTitle")) $("pageTitle").textContent = titles[page];
  $("sidebar")?.classList.remove("open");

  if (page === "dashboard") {
    updateDashboard();
    loadMastraObservability();
  }
  if (page === "tasks") renderTasks();
  if (page === "notes") renderNotes();
  if (page === "reminders") renderReminders();
  if (page === "memory") renderMemories();
}

/* CHAT SYSTEM */

function getCurrentChat() {
  return data.chats.find(chat => chat.id === currentChatId);
}

function newChat() {
  const chat = {
    id: makeId(),
    title: "New conversation",
    messages: [],
    updated: Date.now()
  };

  data.chats.unshift(chat);
  currentChatId = chat.id;
  persist("chats");
  renderHistory();
  renderChat();
  showPage("home");
  $("command")?.focus();
}

function ensureChat() {
  if (!getCurrentChat()) newChat();
  return getCurrentChat();
}

function openChat(id) {
  if (!data.chats.some(chat => chat.id === id)) return;
  currentChatId = id;
  renderChat();
  showPage("home");
}

function renderHistory() {
  const list = $("historyList");
  if (!list) return;

  list.innerHTML = data.chats.slice(0, 25).map(chat => `
    <button class="history-item" data-chat-id="${escapeHTML(chat.id)}">
      ${escapeHTML(chat.title || "Conversation")}
    </button>
  `).join("") || '<p class="muted">No conversations yet.</p>';
}

function linkifyText(value) {
  const source = String(value || "");
  const marker = /\[\[JARVIS_LINK\|([^\]|]+)\|([^\]]+)\]\]/g;

  // Linkify ordinary text only. Never run URL replacement over generated
  // anchor HTML, otherwise it nests anchors inside href attributes.
  function linkifyPlainText(text) {
    const escaped = escapeHTML(text);
    return escaped.replace(/https?:\/\/[^\s<>\"']+/g, url => {
      const cleanUrl = url.replace(/[),.!?;]+$/, "");
      const suffix = url.slice(cleanUrl.length);
      return '<a href="' + cleanUrl +
        '" target="_blank" rel="noopener noreferrer nofollow">Open link ↗</a>' + suffix;
    });
  }

  let output = "";
  let lastIndex = 0;
  let match;

  while ((match = marker.exec(source)) !== null) {
    output += linkifyPlainText(source.slice(lastIndex, match.index));

    const label = match[1].trim();
    const rawUrl = match[2].trim();

    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        output += '<a href="' + escapeHTML(parsed.href) +
          '" target="_blank" rel="noopener noreferrer nofollow">' +
          escapeHTML(label) + '</a>';
      } else {
        output += escapeHTML(label);
      }
    } catch {
      output += escapeHTML(label);
    }

    lastIndex = marker.lastIndex;
  }

  output += linkifyPlainText(source.slice(lastIndex));
  return output;
}
function renderMessageText(message) {
  const source = String(message.text || "");
  const fence = new RegExp("```([a-zA-Z0-9_+#.-]*)[ \\t]*\\n?([\\s\\S]*?)```", "g");
  let output = "", last = 0, index = 0, match;
  while ((match = fence.exec(source)) !== null) {
    output += linkifyText(source.slice(last, match.index));
    const language = escapeHTML(match[1] || "code");
    const code = match[2];
    output += '<div class="jarvis-code-block"><div class="jarvis-code-head"><span>' + language +
      '</span><button type="button" data-copy-code="' + escapeHTML(message.id) + '" data-code-index="' + index +
      '">Copy Code</button></div><pre><code>' + escapeHTML(code) + '</code></pre></div>';
    last = fence.lastIndex; index++;
  }
  output += linkifyText(source.slice(last));
  return output;
}

function messageHTML(message) {
  const isUser = message.role === "user";
  return `<div class="message ${isUser ? "user-message" : "assistant-message"}">` +
    `<div class="avatar">${isUser ? "U" : "J"}</div><div class="message-content">` +
    `<div class="message-name">${isUser ? "YOU" : escapeHTML(data.settings.assistantName)}</div>` +
    `<div class="message-bubble">${renderMessageText(message)}</div>` +
    (isUser ? "" : `<div class="message-tools"><button type="button" class="speech-icon-btn" data-speak="${escapeHTML(message.id)}" title="Speak this reply" aria-label="Speak this reply">🔊</button><button type="button" class="speech-icon-btn" data-stop-speech title="Stop speaking" aria-label="Stop speaking">🔇</button><button data-copy="${escapeHTML(message.id)}">Copy Reply</button></div>`) +
    `</div></div>`;
}

function renderChat() {
  const chatBox = $("chat");
  if (!chatBox) return;

  const chat = getCurrentChat();
  const messages = chat?.messages || [];

  if (!messages.length) {
    chatBox.innerHTML = `
      <div class="message assistant-message">
        <div class="avatar">J</div>
        <div class="message-content">
          <div class="message-name">JARVIS</div>
          <div class="message-bubble">
            Hello! I'm ready. Ask me something or give me a command.
          </div>
        </div>
      </div>`;
    return;
  }

  chatBox.innerHTML = messages.map(messageHTML).join("");
  chatBox.scrollTop = chatBox.scrollHeight;
}

function addMessage(role, text) {
  const chat = ensureChat();

  const message = {
    id: makeId(),
    role,
    text: String(text),
    time: Date.now()
  };

  chat.messages.push(message);
  chat.updated = Date.now();

  if (chat.messages.length === 1 && role === "user") {
    chat.title = String(text).slice(0, 35);
  }

  persist("chats");
  renderHistory();

  const chatBox = $("chat");
  if (chatBox) {
    chatBox.insertAdjacentHTML("beforeend", messageHTML(message));
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  updateDashboard();
  return message;
}

function clearCurrentChat() {
  const chat = getCurrentChat();
  if (!chat || !confirm("Clear this conversation?")) return;

  chat.messages = [];
  chat.title = "New conversation";
  persist("chats");
  renderChat();
  renderHistory();
}

/* SAFE CALCULATOR - DOES NOT USE eval() */

function calculateExpression(source) {
  const input = source.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/");

  if (!input || !/^[0-9+\-*/().%^]+$/.test(input)) {
    throw new Error("Invalid calculation");
  }

  let index = 0;

  function expression() {
    let value = term();
    while (input[index] === "+" || input[index] === "-") {
      const op = input[index++];
      const next = term();
      value = op === "+" ? value + next : value - next;
    }
    return value;
  }

  function term() {
    let value = power();
    while (["*", "/", "%"].includes(input[index])) {
      const op = input[index++];
      const next = power();
      if ((op === "/" || op === "%") && next === 0) {
        throw new Error("Cannot divide by zero");
      }
      if (op === "*") value *= next;
      if (op === "/") value /= next;
      if (op === "%") value %= next;
    }
    return value;
  }

  function power() {
    let value = unary();
    if (input[index] === "^") {
      index++;
      value = Math.pow(value, power());
    }
    return value;
  }

  function unary() {
    if (input[index] === "+") {
      index++;
      return unary();
    }
    if (input[index] === "-") {
      index++;
      return -unary();
    }
    return primary();
  }

  function primary() {
    if (input[index] === "(") {
      index++;
      const value = expression();
      if (input[index] !== ")") throw new Error("Missing bracket");
      index++;
      return value;
    }

    const start = index;
    while (/[0-9.]/.test(input[index] || "")) index++;
    if (start === index) throw new Error("Invalid number");

    const value = Number(input.slice(start, index));
    if (!Number.isFinite(value)) throw new Error("Invalid number");
    return value;
  }

  const result = expression();
  if (index !== input.length || !Number.isFinite(result)) {
    throw new Error("Invalid calculation");
  }

  return Number(result.toFixed(8));
}

/* TASKS, NOTES AND MEMORY */

function addTask(text) {
  data.tasks.unshift({
    id: makeId(),
    text: text.slice(0, 180),
    done: false,
    created: Date.now()
  });
  persist("tasks");
  renderTasks();
  updateDashboard();
}

function addNote(title, content) {
  data.notes.unshift({
    id: makeId(),
    title: title.slice(0, 100),
    content: content.slice(0, 10000),
    created: Date.now()
  });
  persist("notes");
  renderNotes();
  updateDashboard();
}

function addMemory(text) {
  data.memories.unshift({
    id: makeId(),
    text: text.slice(0, 300),
    created: Date.now()
  });
  persist("memories");
  renderMemories();
}

function renderTasks() {
  if (!$("tasksList")) return;

  $("tasksList").innerHTML = data.tasks.map(task => `
    <div class="item-row ${task.done ? "completed" : ""}">
      <input type="checkbox"
        data-task-toggle="${escapeHTML(task.id)}"
        ${task.done ? "checked" : ""}
        aria-label="Complete task">
      <div class="item-main">
        <strong>${escapeHTML(task.text)}</strong>
        <small>${formatDate(task.created)}</small>
      </div>
      <button data-task-delete="${escapeHTML(task.id)}">Delete</button>
    </div>
  `).join("") || '<p class="muted">No tasks yet.</p>';

  const pending = data.tasks.filter(task => !task.done).length;
  if ($("taskSummary")) $("taskSummary").textContent = `${pending} pending`;
  if ($("taskCount")) $("taskCount").textContent = pending;
}

function renderNotes() {
  if (!$("notesList")) return;

  const query = ($("noteSearch")?.value || "").toLowerCase();
  const notes = data.notes.filter(note =>
    (note.title + " " + note.content).toLowerCase().includes(query)
  );

  $("notesList").innerHTML = notes.map(note => `
    <div class="item-row">
      <div class="item-main">
        <strong>${escapeHTML(note.title)}</strong>
        <small>${escapeHTML(note.content)} · ${formatDate(note.created)}</small>
      </div>
      <button data-note-delete="${escapeHTML(note.id)}">Delete</button>
    </div>
  `).join("") || '<p class="muted">No matching notes.</p>';

  if ($("noteCount")) $("noteCount").textContent = data.notes.length;
}

function renderMemories() {
  if (!$("memoryList")) return;

  $("memoryList").innerHTML = data.memories.map(memory => `
    <div class="item-row">
      <div class="item-main">
        <strong>${escapeHTML(memory.text)}</strong>
        <small>${formatDate(memory.created)}</small>
      </div>
      <button data-memory-delete="${escapeHTML(memory.id)}">Delete</button>
    </div>
  `).join("") || '<p class="muted">No memories saved yet.</p>';
}

/* REMINDERS */

function addReminder(text, time) {
  const timestamp = new Date(time).getTime();
  if (!Number.isFinite(timestamp) || timestamp <= Date.now()) return false;

  data.reminders.unshift({
    id: makeId(),
    text: text.slice(0, 180),
    time: timestamp,
    notified: false
  });

  persist("reminders");
  renderReminders();
  updateDashboard();
  return true;
}

function renderReminders() {
  if (!$("remindersList")) return;

  $("remindersList").innerHTML = data.reminders
    .slice()
    .sort((a, b) => a.time - b.time)
    .map(item => `
      <div class="item-row">
        <div class="item-main">
          <strong>${escapeHTML(item.text)}</strong>
          <small>${formatDate(item.time)} ${item.notified ? "· Alerted" : ""}</small>
        </div>
        <button data-reminder-delete="${escapeHTML(item.id)}">Delete</button>
      </div>
    `).join("") || '<p class="muted">No reminders yet.</p>';
}

async function enableNotifications() {
  if (!("Notification" in window)) {
    alert("Notifications are not supported in this browser.");
    return;
  }

  try {
    const permission = await Notification.requestPermission();
    alert(permission === "granted"
      ? "Notifications enabled."
      : "Notification permission was not granted.");
  } catch (error) {
    alert("Could not enable notifications.");
  }
}

function checkReminders() {
  let changed = false;

  data.reminders.forEach(item => {
    if (!item.notified && item.time <= Date.now()) {
      item.notified = true;
      changed = true;

      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(data.settings.assistantName, { body: item.text });
        } catch {
          alert("JARVIS Reminder: " + item.text);
        }
      } else {
        alert("JARVIS Reminder: " + item.text);
      }
    }
  });

  if (changed) {
    persist("reminders");
    renderReminders();
    updateDashboard();
  }
}

/* DASHBOARD */

function updateDashboard() {
  const now = new Date();

  if ($("dashboardTime")) {
    $("dashboardTime").textContent = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  if ($("dashboardDate")) {
    $("dashboardDate").textContent = now.toLocaleDateString([], {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  if ($("chatCount")) $("chatCount").textContent = data.chats.length;
  if ($("taskCount")) {
    $("taskCount").textContent = data.tasks.filter(task => !task.done).length;
  }
  if ($("noteCount")) $("noteCount").textContent = data.notes.length;

  if ($("dashboardReminders")) {
    const upcoming = data.reminders
      .filter(item => !item.notified)
      .sort((a, b) => a.time - b.time)
      .slice(0, 5);

    $("dashboardReminders").innerHTML = upcoming.map(item => `
      <div class="item-row">
        <div class="item-main">
          <strong>${escapeHTML(item.text)}</strong>
          <small>${formatDate(item.time)}</small>
        </div>
      </div>
    `).join("") || '<p class="muted">No upcoming reminders.</p>';
  }
}

/* MAStra OPERATIONS DASHBOARD */
let mastraMetricsLoading = false;

function setMetricText(id, value) {
  const element = $(id);
  if (element) element.textContent = value;
}

function renderMastraRuns(runs) {
  const list = $("mastraRecentRuns");
  if (!list) return;
  const safeRuns = Array.isArray(runs) ? runs.slice(0, 8) : [];
  setMetricText("mastraRecentCount", safeRuns.length + " shown");
  if (!safeRuns.length) {
    list.innerHTML = '<p class="muted">No JARVIS AI operations have been recorded yet.</p>';
    return;
  }
  list.innerHTML = safeRuns.map(run => {
    const status = ["success", "error", "rejected"].includes(run.status) ? run.status : "unknown";
    const operation = ["bridge", "workflow"].includes(run.operation) ? run.operation : "operation";
    const intent = ["chat", "weather", "search", "time", "note", "reminder", "code", "unknown"].includes(run.intent) ? run.intent : "unknown";
    const duration = Number.isFinite(run.durationMs) ? Math.max(0, Math.round(run.durationMs)) + " ms" : "—";
    const timestamp = run.timestamp ? formatDate(run.timestamp) : "Time unavailable";
    return '<article class="mastra-run-row">' +
      '<div class="mastra-run-main"><strong>' + escapeHTML(operation) + ' · ' + escapeHTML(intent) + '</strong>' +
      '<small>' + escapeHTML(timestamp) + '</small></div>' +
      '<span class="mastra-run-duration">' + escapeHTML(duration) + '</span>' +
      '<span class="mastra-run-status status-' + status + '">' + escapeHTML(status) + '</span>' +
      '</article>';
  }).join("");
}

async function loadMastraObservability() {
  if (mastraMetricsLoading) return;
  const status = $("mastraMetricsStatus");
  const button = $("refreshMastraMetrics");
  mastraMetricsLoading = true;
  if (button) button.disabled = true;
  if (status) status.textContent = "Refreshing JARVIS operational metrics…";
  try {
    const result = await fetchJSON("/api/mastra/observability");
    const totals = result.totals || {};
    setMetricText("mastraRunCount", Number.isFinite(totals.runs) ? totals.runs : 0);
    setMetricText("mastraSuccessCount", Number.isFinite(totals.succeeded) ? totals.succeeded : 0);
    setMetricText("mastraFailedCount", Number.isFinite(totals.failed) ? totals.failed : 0);
    setMetricText("mastraAverageDuration", (Number.isFinite(totals.averageDurationMs) ? totals.averageDurationMs : 0) + " ms");
    renderMastraRuns(result.recentRuns);
    if (status) status.textContent = "Connected · metrics are stored in server memory and reset when the server restarts.";
  } catch (error) {
    if (status) status.textContent = "Metrics endpoint is not available yet. Merge the Mastra observability backend update first, then refresh. (" + error.message + ")";
    renderMastraRuns([]);
  } finally {
    mastraMetricsLoading = false;
    if (button) button.disabled = false;
  }
}

/* LIVE WEATHER AND NEWS - RESULTS APPEAR IN CHAT */

async function fetchJSON(url) {
  const response = await fetch(url, {
    method: "GET",
    headers: { "Accept": "application/json" }
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(result.error || `Request failed (${response.status}).`);
  }

  return result;
}

function weatherDescription(code) {
  const map = {
    0: answer("Clear sky", "साफ़ आसमान"),
    1: answer("Mainly clear", "मुख्यतः साफ़"),
    2: answer("Partly cloudy", "आंशिक बादल"),
    3: answer("Overcast", "बादल छाए हुए"),
    45: answer("Fog", "कोहरा"),
    48: answer("Rime fog", "पाला वाला कोहरा"),
    51: answer("Light drizzle", "हल्की बूंदाबांदी"),
    53: answer("Moderate drizzle", "मध्यम बूंदाबांदी"),
    55: answer("Heavy drizzle", "तेज़ बूंदाबांदी"),
    61: answer("Slight rain", "हल्की बारिश"),
    63: answer("Moderate rain", "मध्यम बारिश"),
    65: answer("Heavy rain", "तेज़ बारिश"),
    71: answer("Slight snow", "हल्की बर्फ़बारी"),
    73: answer("Moderate snow", "मध्यम बर्फ़बारी"),
    75: answer("Heavy snow", "तेज़ बर्फ़बारी"),
    80: answer("Rain showers", "बारिश की बौछारें"),
    81: answer("Moderate rain showers", "मध्यम बारिश की बौछारें"),
    82: answer("Heavy rain showers", "तेज़ बारिश की बौछारें"),
    95: answer("Thunderstorm", "आंधी-तूफ़ान"),
    96: answer("Thunderstorm with hail", "ओलों के साथ आंधी"),
    99: answer("Heavy thunderstorm with hail", "तेज़ ओलावृष्टि के साथ तूफ़ान")
  };
  return map[code] || answer("Conditions unavailable", "मौसम की स्थिति उपलब्ध नहीं");
}

function extractWeatherCity(text) {
  let city = String(text || "").trim();

  

city = city
  .replace(/^(please\s+)?(tell me\s+)?(what is\s+)?(the\s+)?/i, "")
  .replace(/^(weather|whether|wheather|wether|forecast)\s*/i, "")
  .replace(/^(in|for|of)\s+/i, "")
  .replace(/^(मौसम)\s*/i, "")
  .replace(/^(का|की|में)\s*/i, "")
  .replace(/\b(today|tomorrow|now|right now|forecast)\b/gi, "")
  .trim();

if (/^(weather|whether|wheather|wether|forecast|today|tomorrow|now|मौसम)?$/i.test(city)) {
  return "";
}

return city;
}

async function getLiveWeather(city) {
  if (!city) {
    return answer(
      "Which city's weather would you like? Try: weather in Jaipur",
      "आप किस शहर का मौसम जानना चाहते हैं? लिखें: मौसम जयपुर"
    );
  }

  const dataWeather = await fetchJSON(
    "/api/live/weather?city=" + encodeURIComponent(city)
  );

  const c = dataWeather.current || {};
  const d = dataWeather.daily || {};
  const place = dataWeather.location || {};
  const hindiLocations = {
    "Bhopal": "भोपाल", "Jaipur": "जयपुर", "Delhi": "दिल्ली",
    "New Delhi": "नई दिल्ली", "Mumbai": "मुंबई", "Pune": "पुणे",
    "Nagpur": "नागपुर", "Indore": "इंदौर", "Lucknow": "लखनऊ",
    "Kolkata": "कोलकाता", "Chennai": "चेन्नई", "Bengaluru": "बेंगलुरु",
    "Hyderabad": "हैदराबाद", "Ahmedabad": "अहमदाबाद", "Jodhpur": "जोधपुर",
    "Udaipur": "उदयपुर", "Ajmer": "अजमेर", "Kota": "कोटा"
  };
  const displayName = currentLanguage() === "hi"
    ? (hindiLocations[place.name] || place.name || "")
    : (place.name || "");
  const displayCountry = currentLanguage() === "hi" && place.country === "India"
    ? "भारत"
    : (place.country || "");
  const location = [displayName, displayCountry].filter(Boolean).join(", ");

  const lines = [
    "🌤️ " + answer("Weather report: ", "मौसम रिपोर्ट: ") + location,
    "",
    "🌡️ " + answer("Temperature: ", "तापमान: ") +
      c.temperature_2m + "°C",
    "🤗 " + answer("Feels like: ", "महसूस हो रहा है: ") +
      c.apparent_temperature + "°C",
    "☁️ " + answer("Conditions: ", "स्थिति: ") +
      weatherDescription(c.weather_code),
    "💧 " + answer("Humidity: ", "नमी: ") +
      c.relative_humidity_2m + "%",
    "💨 " + answer("Wind: ", "हवा: ") +
      c.wind_speed_10m + " km/h",
    "",
    "📅 " + answer("3-day forecast:", "अगले 3 दिनों का अनुमान:")
  ];

  (d.time || []).forEach((date, index) => {
    const day = new Date(date + "T12:00:00").toLocaleDateString(
      currentLanguage() === "hi" ? "hi-IN" : "en-IN",
      { weekday: "long", day: "numeric", month: "short" }
    );

    lines.push(
      `${day}: ${weatherDescription(d.weather_code?.[index])} | ` +
      `${d.temperature_2m_min?.[index]}°C - ` +
      `${d.temperature_2m_max?.[index]}°C | ` +
      answer("Rain chance: ", "बारिश की संभावना: ") +
      `${d.precipitation_probability_max?.[index] ?? "N/A"}%`
    );
  });

  lines.push("");
  lines.push(answer("Source: ", "स्रोत: ") + (dataWeather.source || "Open-Meteo"));

  return lines.join("\n");
}

function extractNewsQuery(text) {
  let query = String(text || "").trim();

  query = query
    .replace(/^(please\s+)?(tell me\s+)?/i, "")
    .replace(/\b(latest|breaking|top|headlines|news|today|show|give me|what is|the)\b/gi, "")
    .replace(/^(समाचार|खबरें|खबर|ताज़ा खबरें|आज की खबरें)\s*/i, "")
    .replace(/\b(about|on|of|for)\b/gi, "")
    .trim();

  return query || "India";
}

function cleanNewsSource(value) {
  let text = String(value || "");

  // RSS providers sometimes return a publisher wrapped in HTML, or HTML
  // encoded as text. Decode common entities, then remove all markup.
  for (let i = 0; i < 2; i++) {
    text = text
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&amp;/gi, "&")
      .replace(/&nbsp;/gi, " ");
  }

  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function getLiveNews(query) {
  const newsData = await fetchJSON(
    "/api/live/news?q=" + encodeURIComponent(query || "India")
  );

  const articles = newsData.articles || [];

  if (!articles.length) {
    return answer(
      "No news articles were found for that topic.",
      "इस विषय पर अभी कोई खबर नहीं मिली।"
    );
  }

  const lines = [
    "📰 " + answer("Latest news: ", "ताज़ा खबरें: ") +
      (newsData.query || query),
    ""
  ];

  articles.forEach((article, index) => {
    lines.push(`${index + 1}. ${article.title}`);
    if (article.source && article.link) {
      lines.push("   " + answer("Source: ", "स्रोत: ") +
        "[[JARVIS_LINK|" + cleanNewsSource(article.source) + "|" + article.link + "]]");
    } else if (article.link) {
      lines.push("   " + answer("Source: ", "स्रोत: ") +
        "[[JARVIS_LINK|Open article|" + article.link + "]]");
    } else if (article.source) {
      lines.push("   " + answer("Source: ", "स्रोत: ") + article.source);
    }
    if (article.published) lines.push("   " + article.published);
    lines.push("");
  });

  return lines.join("\n");
}

/* EXTERNAL WEB SEARCH - ONLY WHEN USER ASKS FOR SEARCH */

function searchWeb(query) {
  const url = "https://www.google.com/search?q=" + encodeURIComponent(query);
  const tab = window.open(url, "_blank");

  if (!tab) {
    return answer(
      "Your browser blocked the search popup. Search for: " + query,
      "ब्राउज़र ने सर्च पॉपअप रोक दिया। खोजें: " + query
    );
  }

  return answer(
    "I opened a web search for: " + query,
    "मैंने वेब सर्च खोला है: " + query
  );
}

/* HTML CALENDAR GENERATOR - WORKS WITHOUT LOCAL AI */
function buildHTMLCalendarReply() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Interactive Calendar</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: system-ui, sans-serif; background: #f3f6fb; color: #172033; }
    .calendar { max-width: 720px; margin: 30px auto; padding: 22px; background: white; border-radius: 18px; box-shadow: 0 12px 35px #15294b18; }
    .calendar-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: clamp(1.25rem, 4vw, 1.8rem); }
    button { border: 0; border-radius: 9px; padding: 10px 14px; background: #245eea; color: white; cursor: pointer; font: inherit; }
    button:focus-visible { outline: 3px solid #91b4ff; outline-offset: 3px; }
    .calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
    .weekday, .day { min-height: 48px; display: grid; place-items: center; border-radius: 9px; }
    .weekday { min-height: 34px; font-weight: 700; color: #63718a; }
    .day { background: #f2f5fa; }
    .day.empty { background: transparent; }
    .day.today { background: #245eea; color: white; font-weight: 700; }
    .calendar-footer { margin-top: 16px; color: #63718a; font-size: .9rem; text-align: center; }
    @media (max-width: 480px) { body { padding: 10px; } .calendar { padding: 14px; } .day { min-height: 42px; } }
  </style>
</head>
<body>
  <main class="calendar" aria-label="Monthly calendar">
    <header class="calendar-header">
      <button id="previousMonth" type="button" aria-label="Previous month">&#8592;</button>
      <h1 id="monthLabel" aria-live="polite"></h1>
      <button id="nextMonth" type="button" aria-label="Next month">&#8594;</button>
    </header>
    <section class="calendar-grid" id="calendarGrid" aria-label="Calendar dates"></section>
    <footer class="calendar-footer"><button id="todayButton" type="button">Today</button></footer>
  </main>
  <script>
    (function () {
      "use strict";
      var visibleMonth = new Date();
      var grid = document.getElementById("calendarGrid");
      var label = document.getElementById("monthLabel");
      var weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

      function renderCalendar() {
        var year = visibleMonth.getFullYear();
        var month = visibleMonth.getMonth();
        var firstDay = new Date(year, month, 1).getDay();
        var daysInMonth = new Date(year, month + 1, 0).getDate();
        var today = new Date();
        label.textContent = visibleMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
        grid.replaceChildren();

        weekdays.forEach(function (name) {
          var heading = document.createElement("div");
          heading.className = "weekday";
          heading.textContent = name;
          heading.setAttribute("role", "columnheader");
          grid.appendChild(heading);
        });

        for (var blank = 0; blank < firstDay; blank += 1) {
          var empty = document.createElement("div");
          empty.className = "day empty";
          empty.setAttribute("aria-hidden", "true");
          grid.appendChild(empty);
        }

        for (var date = 1; date <= daysInMonth; date += 1) {
          var cell = document.createElement("div");
          var isToday = year === today.getFullYear() && month === today.getMonth() && date === today.getDate();
          cell.className = "day" + (isToday ? " today" : "");
          cell.textContent = String(date);
          cell.setAttribute("role", "gridcell");
          if (isToday) cell.setAttribute("aria-current", "date");
          grid.appendChild(cell);
        }
      }

      document.getElementById("previousMonth").addEventListener("click", function () {
        visibleMonth.setMonth(visibleMonth.getMonth() - 1);
        renderCalendar();
      });
      document.getElementById("nextMonth").addEventListener("click", function () {
        visibleMonth.setMonth(visibleMonth.getMonth() + 1);
        renderCalendar();
      });
      document.getElementById("todayButton").addEventListener("click", function () {
        visibleMonth = new Date();
        renderCalendar();
      });
      renderCalendar();
    }());
  </script>
</body>
</html>`;
  return "Here is a complete, self-contained interactive HTML calendar. Save it as calendar.html and open it in a browser.\n\n```html\n" + html + "\n```";
}

/* JARVIS COMMAND BRAIN */

/*
 * Lightweight Flowise-inspired command workflow:
 * normalize -> detect language -> classify intent -> extract slots -> validate.
 * The workflow is deterministic, runs in the browser, and needs no API key.
 */
function normalizeCommandInput(value) {
  return String(value || "").normalize("NFKC").replace(/[\\u200B-\\u200D\\uFEFF]/g, "").trim().slice(0, 4000);
}

function detectCommandLanguage(value) {
  if (/[\\u0900-\\u097F]/.test(value)) return "hi";
  if (/[a-z]/i.test(value)) return "en";
  return $("language")?.value || data.settings.language || "en";
}

function classifyCommandIntent(value) {
  const input = String(value || "").toLowerCase();
  // Order matters: specific multi-tool requests must win over broad keywords.
  if (/\\b(calendar)\\b/i.test(input) && /\\b(html|make|create|build|generate|design)\\b/i.test(input)) return "calendar";
  if (/\\b(chart|graph|plot|visuali[sz]e|bar graph|line graph|pie chart)\\b|चार्ट|ग्राफ/i.test(input)) return "chart";
  if (/\\b(weather|whether|wheather|wether|forecast)\\b|मौसम/i.test(input)) return "weather";
  if (/\\b(news|headlines|breaking news)\\b|समाचार|खबरें|खबर/i.test(input)) return "news";
  if (/^(what time|time now|time please|time|समय क्या|अभी समय)/i.test(input)) return "time";
  if (/^(what date|today's date|date today|date|आज तारीख|आज की तारीख)/i.test(input)) return "date";
  if (/\\b(calculate|calc|solve)\\b|^[0-9\\s.+*/()%^\\-]+$/.test(input)) return "calculation";
  if (/^(add task|task|todo|टास्क जोड़ो)\\b/i.test(input)) return "task.add";
  if (/^(show|list|my)\\s+(my\\s+)?tasks|मेरे टास्क/i.test(input)) return "task.list";
  if (/^(note\\s*:|save note\\b)/i.test(input)) return "note.save";
  if (/^(remember|save memory|याद रखना|याद रखो)\\b/i.test(input)) return "memory.save";
  if (/what do you remember|show memory|my memory|तुम्हें क्या याद है/i.test(input)) return "memory.list";
  if (/show reminders|my reminders|रिमाइंडर दिखाओ/i.test(input)) return "reminder.list";
  if (/^(search for|google|web search)\\s+/i.test(input)) return "web.search";
  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो)\\b/i.test(input)) return "greeting";
  if (/what can you do|help|commands|क्या कर सकते|मदद/i.test(input)) return "help";
  if (/who are you|your name|तुम कौन/i.test(input)) return "identity";
  if (/thank you|thanks|धन्यवाद|शुक्रिया/i.test(input)) return "thanks";
  return "chat";
}

function buildCommandPlan(raw) {
  const input = normalizeCommandInput(raw);
  const language = detectCommandLanguage(input);
  const intent = classifyCommandIntent(input);
  const slots = {};
  if (intent === "weather") slots.city = extractWeatherCity(input);
  if (intent === "news") slots.query = extractNewsQuery(input);
  if (intent === "web.search") slots.query = input.replace(/^(search for|google|web search)\\s*/i, "").trim();
  return { input, language, intent, slots, valid: Boolean(input) };
}

async function runCommandWorkflow(raw) {
  const plan = buildCommandPlan(raw);
  if (!plan.valid) return { ...plan, intent: "empty" };
  // Slot validation is explicit so a tool can ask a follow-up rather than
  // accidentally treating a missing city/topic as a valid request.
  if (plan.intent === "weather" && !plan.slots.city) plan.needsInput = "city";
  if (plan.intent === "news" && !plan.slots.query) plan.slots.query = "India";
  return plan;
}

async function localAnswer(raw) {
  const text = String(raw || "").trim();
  const lower = text.toLowerCase();

  // Devanagari input gets Hindi; Latin-script input gets English.
  responseLanguage = /[\u0900-\u097F]/.test(text)
    ? "hi"
    : /[a-z]/i.test(text)
      ? "en"
      : ($("language")?.value || data.settings.language || "en");

  if (!text) return answer("Please type something.", "कृपया कुछ लिखें।");
  // Generate HTML calendars locally instead of waiting for the language model.
  // This deterministic route works even when WebGPU/CPU model startup is unavailable.
  if (/\bcalendar\b/i.test(text) &&
      (/\bhtml\b/i.test(text) || /\b(make|create|build|generate|design)\b/i.test(text))) {
    return buildHTMLCalendarReply();
  }

  // Complete a weather-chart request when the user supplies the city.
  if (pendingWeatherChart) {
    const chartCity = text
      .replace(/^(in|for|city)\s+/i, "")
      .replace(/\s+(for|next)\s+\\d+\s+days?.*$/i, "")
      .trim();
    if (!chartCity || /^(today|tomorrow|3 days|next week)$/i.test(chartCity)) {
      return answer("Please send a city name, for example Jaipur.", "कृपया शहर का नाम लिखें, जैसे जयपुर।");
    }
    pendingWeatherChart = false;
    const weatherData = await fetchJSON("/api/live/weather?city=" + encodeURIComponent(chartCity));
    if (typeof window.renderWeatherChart === "function") {
      await window.renderWeatherChart(weatherData);
      const place = weatherData.location?.name || chartCity;
      return answer("Weather chart created for " + place + " (3-day forecast). Open Chart Studio to view or download it.", place + " के लिए 3-दिन का मौसम चार्ट बना दिया है। इसे देखने या डाउनलोड करने के लिए Chart Studio खोलें।");
    }
    return answer("Weather data was retrieved, but Chart Studio is not ready. Please refresh and try again.", "मौसम का डेटा मिल गया, लेकिन Chart Studio तैयार नहीं है। कृपया पेज रीफ्रेश करके दोबारा कोशिश करें।");
  }


  // Route chart requests before weather lookup: "weather chart" is not a city.
  const chartRequest = /\b(chart|graph|plot|visuali[sz]e|bar graph|line graph|pie chart)\b|चार्ट|ग्राफ/i.test(lower);
  if (chartRequest) {
    if (typeof window.showStudio === "function") window.showStudio("chart");
    if (/\b(weather|forecast|temperature|rain|humidity)\b|मौसम|बारिश|तापमान/i.test(lower)) {
      pendingWeatherChart = true;
      return answer(
        "I can make a 3-day weather chart. Which city should I use? For example: Jaipur.",
        "मैं 3-दिन का मौसम चार्ट बना सकता हूँ। किस शहर का उपयोग करूँ? उदाहरण: जयपुर।"
      );
    }
    return answer(
      "Chart Studio is open. Enter labels and values, then tap Generate chart. You can also ask me to help prepare the data.",
      "चार्ट स्टूडियो खुल गया है। लेबल और मान भरें, फिर Generate chart दबाएँ।"
    );
  }

  // Weather lookup is only for actual weather questions, not chart requests.
  if (/\b(weather|whether|wheather|wether|forecast)\b|मौसम/i.test(lower)) {
    return await getLiveWeather(extractWeatherCity(text));
  }

  // News must be checked before generic web search.
  if (/\b(news|headlines|breaking news)\b|समाचार|खबरें|खबर/i.test(lower)) {
    return await getLiveNews(extractNewsQuery(text));
  }

  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो)/i.test(lower)) {
    return answer(
      `Hello! I'm ${data.settings.assistantName}. How can I help you?`,
      `नमस्ते! मैं ${data.settings.assistantName} हूँ। मैं आपकी क्या मदद कर सकता हूँ?`
    );
  }

  if (/what can you do|help|commands|क्या कर सकते|मदद/i.test(lower)) {
    return answer(
      "Here is what I can do:\n\n" +
      "• Tell time and date\n" +
      "• Show live weather inside chat\n" +
      "• Show news headlines inside chat\n" +
      "• Calculate maths\n" +
      "• Add and manage tasks\n" +
      "• Save notes and memories\n" +
      "• Create reminders\n" +
      "• Open Google searches when you say 'search for'\n" +
      "• Speak answers when you press Speak\n\n" +
      "Try: weather in Jaipur, latest news, news about technology, add task finish homework, note: shopping list, calculate 25*4.",
      "मैं ये काम कर सकता हूँ:\n\n" +
      "• समय और तारीख बताना\n" +
      "• चैट में लाइव मौसम दिखाना\n" +
      "• चैट में समाचार दिखाना\n" +
      "• गणना करना\n" +
      "• टास्क, नोट्स और मेमोरी सेव करना\n" +
      "• रिमाइंडर बनाना\n" +
      "• Google सर्च खोलना\n\n" +
      "उदाहरण: मौसम जयपुर, latest news, calculate 25*4"
    );
  }

  if (/^(what time|time now|time please|time|समय क्या|अभी समय)/i.test(lower)) {
    return new Date().toLocaleTimeString(
      currentLanguage() === "hi" ? "hi-IN" : "en-IN",
      { hour: "numeric", minute: "2-digit", second: "2-digit" }
    );
  }

  if (/^(what date|today's date|date today|date|आज तारीख|आज की तारीख)/i.test(lower)) {
    return new Date().toLocaleDateString(
      currentLanguage() === "hi" ? "hi-IN" : "en-IN",
      { weekday: "long", year: "numeric", month: "long", day: "numeric" }
    );
  }

  const calc = text.match(/^(?:calculate|calc|solve)\s+(.+)$/i) ||
    text.match(/^(\d[\d\s.+\-*/()%^]*\d|\d+)$/);

  if (calc) {
    try {
      return answer("Result: ", "उत्तर: ") +
        calculateExpression(calc[1] || text);
    } catch {
      return answer(
        "I couldn't calculate that. Please check the expression.",
        "गणना नहीं हो पाई। कृपया दोबारा जाँचें।"
      );
    }
  }

  const taskMatch = text.match(
    /^(?:add task|task|todo|टास्क जोड़ो)\s*[:\-]?\s*(.+)$/i
  );

  if (taskMatch) {
    addTask(taskMatch[1]);
    return answer("Task added: ", "टास्क जोड़ दिया: ") + taskMatch[1];
  }

  if (/^(show|list|my)\s+(my\s+)?tasks|मेरे टास्क/i.test(lower)) {
    showPage("tasks");
    const pending = data.tasks.filter(task => !task.done);

    return pending.length
      ? answer("Your pending tasks:\n", "आपके बाकी टास्क:\n") +
        pending.map((task, index) => `${index + 1}. ${task.text}`).join("\n")
      : answer("You have no pending tasks.", "आपके कोई बाकी टास्क नहीं हैं।");
  }

  const noteMatch = text.match(/^note\s*:\s*(.+)$/i) ||
    text.match(/^save note\s+(.+)$/i);

  if (noteMatch) {
    addNote(noteMatch[1].slice(0, 60), noteMatch[1]);
    return answer("Note saved successfully.", "नोट सेव हो गया।");
  }

  if (/show notes|my notes|मेरे नोट्स/i.test(lower)) {
    showPage("notes");
    return answer(
      `You have ${data.notes.length} saved notes.`,
      `आपके ${data.notes.length} नोट्स सेव हैं।`
    );
  }

  const rememberMatch = text.match(
    /^(?:remember|save memory|याद रखना|याद रखो)\s*[:\-]?\s*(.+)$/i
  );

  if (rememberMatch) {
    addMemory(rememberMatch[1]);
    return answer(
      "I'll remember that on this device.",
      "मैं इसे इस डिवाइस पर याद रखूँगा।"
    );
  }

  if (/what do you remember|show memory|my memory|तुम्हें क्या याद है/i.test(lower)) {
    showPage("memory");
    return data.memories.length
      ? answer("Your saved memories:\n", "आपकी सेव की गई यादें:\n") +
        data.memories.map((memory, index) =>
          `${index + 1}. ${memory.text}`
        ).join("\n")
      : answer("You haven't saved any memories yet.", "अभी कोई मेमोरी सेव नहीं है।");
  }

  if (/show reminders|my reminders|रिमाइंडर दिखाओ/i.test(lower)) {
    showPage("reminders");
    return answer(
      `You have ${data.reminders.length} reminders.`,
      `आपके ${data.reminders.length} रिमाइंडर हैं।`
    );
  }

  if (/open calculator|calculator खोल/i.test(lower)) {
    return answer(
      "Type a calculation, for example: calculate 125*8",
      "गणना लिखें, उदाहरण: calculate 125*8"
    );
  }

  if (/^(search for|google|web search)\s+/i.test(text)) {
    return searchWeb(text.replace(/^(search for|google|web search)\s*/i, ""));
  }

  if (/who are you|your name|तुम कौन/i.test(lower)) {
    return answer(
      `I'm ${data.settings.assistantName}, your local personal assistant. Enable the on-device AI model in Settings for open-ended questions and coding help.`,
      `मैं ${data.settings.assistantName} हूँ। सामान्य सवालों और कोडिंग सहायता के लिए Settings में ऑन-डिवाइस AI मॉडल चालू करें।`
    );
  }

  if (/thank you|thanks|धन्यवाद|शुक्रिया/i.test(lower)) {
    return answer("You're welcome!", "आपका स्वागत है!");
  }

  // Wait for model startup while allowing slow downloads to continue.
// A timeout is triggered only after a long period with no progress, or a hard
// safety limit. The initialization promise is shared and is not cancelled.
async function waitForLocalAIStartup() {
  const ai = window.JARVIS_AI;
  if (!ai) return false;
  const startup = ai.initialize();
  const startedAt = Date.now();
  // Mobile browsers can spend several minutes initializing the WASM runtime
  // after the model files report "done". Do not mistake that finalization
  // phase for a stalled download.
  const maxStartupMs = 30 * 60 * 1000;
  const maxIdleMs = 10 * 60 * 1000;

  while (true) {
    if (ai.isReady?.()) return true;
    if (Date.now() - startedAt > maxStartupMs) {
      throw new Error("Local AI startup exceeded the 30-minute safety limit. Check your connection and try again.");
    }
    const lastProgressAt = ai.getLastProgressAt?.() || startedAt;
    if (Date.now() - lastProgressAt > maxIdleMs) {
      throw new Error("Local AI has made no progress for 10 minutes. Check your connection and Local AI status, then retry.");
    }
    const completed = await Promise.race([
      startup.then(value => ({ done: true, value })),
      new Promise(resolve => setTimeout(() => resolve({ done: false }), 1000))
    ]);
    if (completed.done) return Boolean(completed.value);
  }
}

// Use the automatically-started on-device model for open-ended questions.
  // If a user asks before the first model download finishes, wait for that same startup.
  // Deterministic commands above always take priority.
  if (window.JARVIS_AI && !window.JARVIS_AI.isReady?.()) {
    try {
      const status = $("localAIStatus");
      if (status) status.textContent = "JARVIS is finishing the first Local AI setup. Please wait...";
      await waitForLocalAIStartup();
    } catch (error) {
      console.warn("Local AI startup is still unavailable:", error);
      const status = $("localAIStatus");
      if (status) status.textContent = "Local AI is taking longer than expected. Keep this page open and use Try Local AI Again if it does not finish. Built-in commands remain available.";
      const retryButton = $("enableLocalAIButton");
      if (retryButton && !window.JARVIS_AI?.isReady?.()) {
        retryButton.disabled = false;
        retryButton.textContent = "Try Local AI Again";
      }
    }
  }
  if (window.JARVIS_AI?.isReady?.()) {
    const chat = getCurrentChat();
    const history = (chat?.messages || [])
      .slice(-9, -1)
      .map(message => ({
        role: message.role === "user" ? "user" : "assistant",
        content: String(message.text || "").slice(0, 1800)
      }));

    try {
      const generated = await window.JARVIS_AI.reply(text, currentLanguage(), history);
      if (generated) return generated;
    } catch (error) {
      console.warn("Local AI reply failed; using offline fallback:", error);
    }
  }

  return answer(
    "I couldn't start the on-device AI in time. Your message is safe; please check the Local AI status in Settings. If it remains stuck, this device/browser may not support the model. Built-in JARVIS commands are still available.",
    "On-device AI समय पर शुरू नहीं हो पाया। आपका संदेश सुरक्षित है। कृपया Settings में Local AI status देखें। यदि यह अटका रहे, तो आपका डिवाइस/ब्राउज़र इस मॉडल को support नहीं कर सकता। JARVIS के built-in commands अभी भी उपलब्ध हैं।"
  );
}

/* Fast-path HTML calendar requests before any Local AI startup or inference. */
function isHTMLCalendarRequest(value) {
  const input = String(value || "").toLowerCase();
  const asksForCalendar = /\bcalendar\b/.test(input);
  const asksForHTML = /\bhtml\b|\bweb\s*page\b/.test(input);
  const asksToCreate = /\b(make|create|build|generate|design|show|write)\b/.test(input);
  return asksForCalendar && (asksForHTML || asksToCreate);
}

/* SEND MESSAGE - WAITS FOR LIVE WEATHER/NEWS */

async function notifyMastraBridge(userMessage, assistantReply) {
  const plan = buildCommandPlan(userMessage);
  const intentMap = {
    weather: "weather", news: "search", "web.search": "search",
    time: "time", "note.save": "note", "memory.save": "note",
    "reminder.list": "reminder", calendar: "code", chat: "chat"
  };
  const intent = intentMap[plan.intent] || "chat";

  try {
    const response = await fetch("/api/mastra/bridge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intent,
        payload: {
          userMessage: String(userMessage).slice(0, 4000),
          assistantReply: String(assistantReply).slice(0, 4000)
        }
      })
    });
    if (!response.ok) throw new Error("Mastra bridge returned " + response.status);
    return await response.json();
  } catch (error) {
    // Mastra is an optional orchestration layer; never break normal chat if unavailable.
    console.warn("Mastra bridge unavailable; continuing with browser-local AI:", error.message);
    return null;
  }
}

async function sendCommand() {
  const input = $("command");
  if (!input || sending) return;

  const text = input.value.trim();
  if (!text) return;

  sending = true;
  input.value = "";
  input.style.height = "auto";

  showPage("home");
  addMessage("user", text);

  const button = $("sendButton");
  if (button) {
    button.disabled = true;
    button.textContent = "Thinking...";
  }

  try {
    // HTML calendars are deterministic and must never wait for Local AI.
    const reply = isHTMLCalendarRequest(text)
      ? buildHTMLCalendarReply()
      : await localAnswer(text);
    addMessage("assistant", reply);
    await notifyMastraBridge(text, reply);
  } catch (error) {
    console.error("JARVIS command error:", error);

    addMessage(
      "assistant",
      answer(
        "I couldn't retrieve that information. Check that the JARVIS live API is deployed, then try again. Details: " + error.message,
        "जानकारी प्राप्त नहीं हो सकी। जाँचें कि JARVIS लाइव API deploy है, फिर दोबारा कोशिश करें। विवरण: " + error.message
      )
    );
  } finally {
    responseLanguage = null;
    sending = false;
    if (button) {
      button.disabled = false;
      button.textContent = "Send ↗";
    }
    input.focus();
  }
}

function runQuick(command) {
  if (!$("command")) return;
  $("command").value = command;
  sendCommand();
}

/* VOICE OUTPUT - SILENT UNTIL USER PRESSES SPEAK */

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech output is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = currentLanguage() === "hi" ? "hi-IN" : "en-IN";
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

/* VOICE INPUT */

function setupRecognition() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) return;

  recognition = new SpeechRecognition();
  recognition.lang = currentLanguage() === "hi" ? "hi-IN" : "en-IN";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    listening = true;
    if ($("voiceButton")) $("voiceButton").textContent = "⏹";
    if ($("voiceStatus")) $("voiceStatus").textContent = "Listening...";
  };

  recognition.onresult = event => {
    const transcript =
      event.results[event.results.length - 1][0].transcript;

    if ($("command")) $("command").value = transcript;
    voiceLoopEnabled = false;
    sendCommand();
  };

  recognition.onerror = event => {
    console.warn("Voice error:", event.error);
    if ($("voiceStatus")) {
      $("voiceStatus").textContent = "Voice error: " + event.error;
    }
  };

  recognition.onend = () => {
    listening = false;
    if ($("voiceButton")) $("voiceButton").textContent = "🎙";

    if (voiceLoopEnabled && data.settings.continuousVoice) {
      setTimeout(() => {
        if (voiceLoopEnabled && recognition) {
          try {
            recognition.start();
          } catch (error) {
            console.warn(error);
          }
        }
      }, 500);
    } else if ($("voiceStatus")) {
      $("voiceStatus").textContent =
        "Enter to send · Shift + Enter for new line";
    }
  };
}

function startVoice() {
  if (!recognition) {
    alert("Voice input is not supported. Try Chrome.");
    return;
  }

  if (listening) {
    voiceLoopEnabled = false;
    recognition.stop();
    return;
  }

  recognition.lang = currentLanguage() === "hi" ? "hi-IN" : "en-IN";
  voiceLoopEnabled = data.settings.continuousVoice;

  try {
    recognition.start();
  } catch (error) {
    console.warn(error);
    if ($("voiceStatus")) {
      $("voiceStatus").textContent = "Could not start voice input.";
    }
  }
}

/* SETTINGS */

function saveSettings() {
  data.settings.assistantName =
    ($("assistantName")?.value.trim() || "JARVIS").slice(0, 30);

  data.settings.language = $("defaultLanguage")?.value || "en";
  data.settings.continuousVoice = $("continuousVoice")?.checked || false;
  data.settings.live2dModelUrl = $("live2dModelUrl")?.value.trim() || "";
  data.settings.live2dCoreUrl = $("live2dCoreUrl")?.value.trim() || "";
  data.settings.live2dEnabled = $("live2dModeToggle")?.checked || false;
  data.theme = $("darkTheme")?.checked ? "dark" : "light";

  saveStore(STORE.settings, data.settings);
  saveStore(STORE.theme, data.theme);
  applyTheme();

  if ($("language")) $("language").value = data.settings.language;
  if ($("statusText")) $("statusText").textContent = "Settings saved";

  if (recognition) {
    recognition.lang = currentLanguage() === "hi" ? "hi-IN" : "en-IN";
  }

  renderChat();
}

/* BACKUP AND RESTORE */

function exportData() {
  const backup = {
    app: "JARVIS",
    version: 7.2,
    exportedAt: new Date().toISOString(),
    data
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "jarvis-backup-" +
    new Date().toISOString().slice(0, 10) + ".json";
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importData(file) {
  if (!file) return;

  try {
    const backup = JSON.parse(await file.text());

    if (!backup || backup.app !== "JARVIS" || !backup.data) {
      throw new Error("Invalid JARVIS backup.");
    }

    const incoming = backup.data;
    const keys = ["chats", "tasks", "notes", "reminders", "memories"];

    for (const key of keys) {
      if (incoming[key] !== undefined && !Array.isArray(incoming[key])) {
        throw new Error("Invalid backup section: " + key);
      }
    }

    if (!confirm("Restore backup? Existing local data will be replaced.")) {
      return;
    }

    keys.forEach(key => {
      data[key] = incoming[key] || [];
      persist(key);
    });

    data.settings = {
      ...DEFAULT_SETTINGS,
      ...(incoming.settings || {})
    };
    data.theme = incoming.theme === "dark" ? "dark" : "light";

    saveStore(STORE.settings, data.settings);
    saveStore(STORE.theme, data.theme);

    currentChatId = data.chats[0]?.id || null;
    if (!currentChatId) newChat();

    applyTheme();
    refreshAll();
    alert("Backup restored successfully.");
  } catch (error) {
    alert("Could not restore backup: " + error.message);
  } finally {
    if ($("importFile")) $("importFile").value = "";
  }
}

function clearAllData() {
  if (!confirm("Delete all JARVIS data from this browser?")) return;

  Object.values(STORE).forEach(key => localStorage.removeItem(key));

  data = {
    chats: [],
    tasks: [],
    notes: [],
    reminders: [],
    memories: [],
    settings: { ...DEFAULT_SETTINGS },
    theme: "light"
  };

  currentChatId = null;
  newChat();
  applyTheme();
  refreshAll();
  alert("JARVIS local data cleared.");
}

/* REFRESH */

function refreshAll() {
  renderHistory();
  renderChat();
  renderTasks();
  renderNotes();
  renderReminders();
  renderMemories();
  updateDashboard();

  if ($("assistantName")) {
    $("assistantName").value = data.settings.assistantName;
  }
  if ($("defaultLanguage")) {
    $("defaultLanguage").value = data.settings.language;
  }
  if ($("continuousVoice")) {
    $("continuousVoice").checked = data.settings.continuousVoice;
  }
  if ($("live2dModelUrl")) {
    $("live2dModelUrl").value = data.settings.live2dModelUrl || "";
  }
  if ($("live2dCoreUrl")) {
    $("live2dCoreUrl").value = data.settings.live2dCoreUrl || "";
  }
  if ($("live2dModeToggle")) {
    $("live2dModeToggle").checked = Boolean(data.settings.live2dEnabled);
  }
  if ($("language")) {
    $("language").value = data.settings.language;
  }

  applyTheme();
}

/* EVENT HANDLERS */

function setupEvents() {
  document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.page));
  });

  $("newChatButton")?.addEventListener("click", newChat);
  $("refreshMastraMetrics")?.addEventListener("click", loadMastraObservability);
  $("themeButton")?.addEventListener("click", toggleTheme);

  $("menuButton")?.addEventListener("click", () => {
    $("sidebar")?.classList.toggle("open");
  });

  $("sendButton")?.addEventListener("click", sendCommand);
  $("voiceButton")?.addEventListener("click", startVoice);
  $("stopSpeechButton")?.addEventListener("click", stopSpeaking);
  $("clearChatButton")?.addEventListener("click", clearCurrentChat);

  $("command")?.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendCommand();
    }
  });

  $("command")?.addEventListener("input", event => {
    event.target.style.height = "auto";
    event.target.style.height =
      Math.min(event.target.scrollHeight, 130) + "px";
  });

  $("language")?.addEventListener("change", () => {
    if (recognition) {
      recognition.lang = currentLanguage() === "hi" ? "hi-IN" : "en-IN";
    }
  });

  $("chat")?.addEventListener("click", event => {
    const stopSpeech = event.target.closest("[data-stop-speech]");
    const speakId = event.target.closest("[data-speak]")?.dataset.speak;
    const copyId = event.target.closest("[data-copy]")?.dataset.copy;
    const codeButton = event.target.closest("[data-copy-code]");
    const codeId = codeButton?.dataset.copyCode;
    const codeIndex = Number(codeButton?.dataset.codeIndex);
    const chat = getCurrentChat();
    if (stopSpeech) stopSpeaking();
    if (!chat) return;

    if (speakId) {
      const message = chat.messages.find(item => item.id === speakId);
      if (message) speakText(message.text);
    }

    if (copyId) {
      const message = chat.messages.find(item => item.id === copyId);
      if (message) copyText(message.text, event.target.closest("[data-copy]"));
    }
    if (codeId && Number.isInteger(codeIndex) && codeIndex >= 0) {
      const message = chat.messages.find(item => item.id === codeId);
      if (message) {
        const blocks = [...String(message.text || "").matchAll(new RegExp("```[a-zA-Z0-9_+#.-]*[ \\t]*\\n?([\\s\\S]*?)```", "g"))];
        if (blocks[codeIndex]) copyText(blocks[codeIndex][1], codeButton);
      }
    }
  });
  function copyText(value, button) {
    if (!navigator.clipboard?.writeText) { alert("Clipboard is not supported in this browser."); return; }
    navigator.clipboard.writeText(value).then(() => {
      if (button) { const original = button.textContent; button.textContent = "Copied!"; setTimeout(() => button.textContent = original, 1400); }
    }).catch(() => alert("Copy unavailable."));
  }

  $("historyList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-chat-id]");
    if (button) openChat(button.dataset.chatId);
  });

  document.querySelectorAll(".quick-card").forEach(button => {
    button.addEventListener("click", () => {
      runQuick(button.dataset.command || "What can you do?");
    });
  });

  $("taskForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const value = $("taskInput").value.trim();
    if (!value) return;
    addTask(value);
    $("taskInput").value = "";
  });

  $("tasksList")?.addEventListener("change", event => {
    const id = event.target.dataset.taskToggle;
    if (!id) return;

    const task = data.tasks.find(item => item.id === id);
    if (!task) return;

    task.done = event.target.checked;
    persist("tasks");
    renderTasks();
    updateDashboard();
  });

  $("tasksList")?.addEventListener("click", event => {
    const id = event.target.closest("[data-task-delete]")?.dataset.taskDelete;
    if (!id) return;

    data.tasks = data.tasks.filter(item => item.id !== id);
    persist("tasks");
    renderTasks();
    updateDashboard();
  });

  $("noteForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const title = $("noteTitle").value.trim();
    const content = $("noteText").value.trim();
    if (!title || !content) return;

    addNote(title, content);
    $("noteTitle").value = "";
    $("noteText").value = "";
  });

  $("noteSearch")?.addEventListener("input", renderNotes);

  $("notesList")?.addEventListener("click", event => {
    const id = event.target.closest("[data-note-delete]")?.dataset.noteDelete;
    if (!id) return;

    data.notes = data.notes.filter(item => item.id !== id);
    persist("notes");
    renderNotes();
    updateDashboard();
  });

  $("reminderForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const text = $("reminderText").value.trim();
    const time = $("reminderTime").value;

    if (!addReminder(text, time)) {
      alert("Please select a future date and time.");
      return;
    }

    $("reminderText").value = "";
    $("reminderTime").value = "";
  });

  $("remindersList")?.addEventListener("click", event => {
    const id = event.target.closest("[data-reminder-delete]")?.dataset.reminderDelete;
    if (!id) return;

    data.reminders = data.reminders.filter(item => item.id !== id);
    persist("reminders");
    renderReminders();
    updateDashboard();
  });

  $("notificationButton")?.addEventListener("click", enableNotifications);

  $("memoryForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const value = $("memoryInput").value.trim();
    if (!value) return;

    addMemory(value);
    $("memoryInput").value = "";
  });

  $("memoryList")?.addEventListener("click", event => {
    const id = event.target.closest("[data-memory-delete]")?.dataset.memoryDelete;
    if (!id) return;

    data.memories = data.memories.filter(item => item.id !== id);
    persist("memories");
    renderMemories();
  });

  $("saveSettingsButton")?.addEventListener("click", saveSettings);

  $("darkTheme")?.addEventListener("change", () => {
    data.theme = $("darkTheme").checked ? "dark" : "light";
    saveStore(STORE.theme, data.theme);
    applyTheme();
  });

  $("exportButton")?.addEventListener("click", exportData);
  $("importFile")?.addEventListener("change", event => {
    importData(event.target.files[0]);
  });
  $("clearDataButton")?.addEventListener("click", clearAllData);

  window.addEventListener("beforeunload", () => {
    voiceLoopEnabled = false;
    stopSpeaking();
  });
}

/* PWA */

function setupPWA() {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("./service-worker.js")
      .then(() => console.log("JARVIS offline support registered."))
      .catch(error => console.warn("PWA error:", error));
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    if ($("installButton")) $("installButton").hidden = false;
  });

  $("installButton")?.addEventListener("click", async () => {
    if (!installPrompt) {
      alert("Open browser menu and choose Add to Home screen.");
      return;
    }

    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    if ($("installButton")) $("installButton").hidden = true;
  });
}

/* START JARVIS */

function initialize() {
  try {
    loadData();
    currentChatId = data.chats[0]?.id || null;

    if (!currentChatId) {
      const chat = {
        id: makeId(),
        title: "New conversation",
        messages: [],
        updated: Date.now()
      };

      data.chats.unshift(chat);
      currentChatId = chat.id;
      persist("chats");
    }

    applyTheme();
    refreshAll();
    setupEvents();
    setupRecognition();
    setupPWA();

    updateDashboard();
    setInterval(updateDashboard, 30000);
    setInterval(checkReminders, 15000);
    checkReminders();

    console.log("JARVIS 7.2 started successfully.");
  } catch (error) {
    console.error("JARVIS startup error:", error);
    alert("JARVIS could not start. Please reload the website.");
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
