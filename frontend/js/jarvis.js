"use strict";

/* JARVIS 7.0 - Local-first personal assistant */

const STORE = {
  chats: "jarvis7_chats",
  notes: "jarvis7_notes",
  tasks: "jarvis7_tasks",
  reminders: "jarvis7_reminders",
  memories: "jarvis7_memories",
  settings: "jarvis7_settings",
  theme: "jarvis7_theme"
};

const defaults = {
  assistantName: "JARVIS",
  language: "en",
  continuousVoice: false
};

let data = {
  chats: [],
  notes: [],
  tasks: [],
  reminders: [],
  memories: [],
  settings: { ...defaults },
  theme: "light"
};

let currentChatId = null;
let recognition = null;
let listening = false;
let voiceLoopEnabled = false;
let installPrompt = null;
let lastReminderCheck = 0;

const $ = id => document.getElementById(id);
const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function readStore(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage error:", error);
    alert("JARVIS could not save this data. Your browser storage may be full.");
    return false;
  }
}

function loadData() {
  data.chats = readStore(STORE.chats, []);
  data.notes = readStore(STORE.notes, []);
  data.tasks = readStore(STORE.tasks, []);
  data.reminders = readStore(STORE.reminders, []);
  data.memories = readStore(STORE.memories, []);
  data.settings = { ...defaults, ...readStore(STORE.settings, {}) };
  data.theme = readStore(STORE.theme, "light");

  for (const key of ["chats", "notes", "tasks", "reminders", "memories"]) {
    if (!Array.isArray(data[key])) data[key] = [];
  }
}

function persist(key) {
  return saveStore(STORE[key], data[key]);
}

function saveSettings() {
  data.settings.assistantName = ($("assistantName").value.trim() || "JARVIS").slice(0, 30);
  data.settings.language = $("defaultLanguage").value;
  data.settings.continuousVoice = $("continuousVoice").checked;
  data.theme = $("darkTheme").checked ? "dark" : "light";

  saveStore(STORE.settings, data.settings);
  saveStore(STORE.theme, data.theme);
  applyTheme();
  $("language").value = data.settings.language;
  $("statusText").textContent = "Settings saved";
  setTimeout(() => $("statusText").textContent = "Your personal command center", 1800);
}

function applyTheme() {
  document.body.classList.toggle("dark", data.theme === "dark");
  if ($("darkTheme")) $("darkTheme").checked = data.theme === "dark";
  if ($("themeButton")) $("themeButton").textContent = data.theme === "dark" ? "☀" : "☾";
}

function toggleTheme() {
  data.theme = data.theme === "dark" ? "light" : "dark";
  saveStore(STORE.theme, data.theme);
  applyTheme();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatDate(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short"
  });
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

  Object.entries(pages).forEach(([name, id]) => {
    $(id).classList.toggle("active-page", name === page);
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const titles = {
    home: "JARVIS Assistant",
    dashboard: "Dashboard",
    tasks: "My tasks",
    notes: "My notes",
    reminders: "Reminders",
    memory: "My memory",
    settings: "Settings"
  };

  $("pageTitle").textContent = titles[page] || "JARVIS";
  $("sidebar").classList.remove("open");

  if (page === "dashboard") updateDashboard();
  if (page === "tasks") renderTasks();
  if (page === "notes") renderNotes();
  if (page === "reminders") renderReminders();
  if (page === "memory") renderMemories();
}

function newChat() {
  currentChatId = makeId();
  data.chats.unshift({
    id: currentChatId,
    title: "New conversation",
    messages: [],
    updated: Date.now()
  });

  persist("chats");
  renderHistory();
  renderChat();
  showPage("home");
  $("command").focus();
}

function getCurrentChat() {
  return data.chats.find(chat => chat.id === currentChatId);
}

function ensureChat() {
  if (!getCurrentChat()) newChat();
  return getCurrentChat();
}

function renderHistory() {
  $("historyList").innerHTML = data.chats.slice(0, 25).map(chat => `
    <button class="history-item" data-chat-id="${escapeHTML(chat.id)}">
      ${escapeHTML(chat.title || "Conversation")}
    </button>
  `).join("") || '<p class="muted">No conversations yet.</p>';
}

function openChat(id) {
  if (!data.chats.some(chat => chat.id === id)) return;
  currentChatId = id;
  renderChat();
  showPage("home");
}

function renderChat() {
  const chat = getCurrentChat();
  const messages = chat ? chat.messages : [];

  if (!messages.length) {
    $("chat").innerHTML = `
      <div class="message assistant-message">
        <div class="avatar">J</div>
        <div class="message-content">
          <div class="message-name">JARVIS</div>
          <div class="message-bubble">Hello! I'm ready. Ask me something or give me a command.</div>
        </div>
      </div>`;
    return;
  }

  $("chat").innerHTML = messages.map(message => messageHTML(message)).join("");
  $("chat").scrollTop = $("chat").scrollHeight;
}

function messageHTML(message) {
  const user = message.role === "user";
  return `
    <div class="message ${user ? "user-message" : "assistant-message"}">
      <div class="avatar">${user ? "U" : "J"}</div>
      <div class="message-content">
        <div class="message-name">${user ? "YOU" : escapeHTML(data.settings.assistantName)}</div>
        <div class="message-bubble">${escapeHTML(message.text)}</div>
        ${user ? "" : `<div class="message-tools">
          <button data-speak="${escapeHTML(message.id)}">🔊 Speak</button>
          <button data-copy="${escapeHTML(message.id)}">Copy</button>
        </div>`}
      </div>
    </div>`;
}

function addMessage(role, text) {
  const chat = ensureChat();
  const message = { id: makeId(), role, text: String(text), time: Date.now() };
  chat.messages.push(message);
  chat.updated = Date.now();

  if (chat.messages.length === 1 && role === "user") {
    chat.title = String(text).slice(0, 35);
  }

  persist("chats");
  renderHistory();
  $("chat").insertAdjacentHTML("beforeend", messageHTML(message));
  $("chat").scrollTop = $("chat").scrollHeight;
  updateDashboard();
  return message;
}

function getTextLanguage() {
  return $("language").value || data.settings.language || "en";
}

function answer(en, hi) {
  return getTextLanguage() === "hi" ? hi : en;
}

/* Safe arithmetic parser: no eval() or Function() */

function calculateExpression(source) {
  const input = source.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/");
  if (!input || !/^[0-9+\-*/().%^]+$/.test(input)) {
    throw new Error("Invalid calculation");
  }

  let index = 0;

  function expression() {
    let value = term();
    while (input[index] === "+" || input[index] === "-") {
      const operator = input[index++];
      const next = term();
      value = operator === "+" ? value + next : value - next;
    }
    return value;
  }

  function term() {
    let value = power();
    while (["*", "/", "%"].includes(input[index])) {
      const operator = input[index++];
      const next = power();
      if ((operator === "/" || operator === "%") && next === 0) {
        throw new Error("Cannot divide by zero");
      }
      if (operator === "*") value *= next;
      if (operator === "/") value /= next;
      if (operator === "%") value %= next;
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

function searchWeb(query) {
  const url = "https://www.google.com/search?q=" + encodeURIComponent(query);
  window.open(url, "_blank", "noopener,noreferrer");
  return answer(
    `I opened a web search for: ${query}. Live web results need an internet connection.`,
    `मैंने "${query}" के लिए वेब सर्च खोला है। लाइव परिणामों के लिए इंटरनेट चाहिए।`
  );
}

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

function addReminder(text, time) {
  const timestamp = new Date(time).getTime();
  if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
    return false;
  }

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

function addMemory(text) {
  data.memories.unshift({
    id: makeId(),
    text: text.slice(0, 300),
    created: Date.now()
  });
  persist("memories");
  renderMemories();
}

function localAnswer(raw) {
  const text = raw.trim();
  const lower = text.toLowerCase();
  const lang = getTextLanguage();

  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो)\b?/i.test(lower)) {
    return answer(
      `Hello! I'm ${data.settings.assistantName}. How can I help you?`,
      `नमस्ते! मैं ${data.settings.assistantName} हूँ। मैं आपकी क्या मदद कर सकता हूँ?`
    );
  }

  if (/what can you do|help|commands|क्या कर सकते|मदद/i.test(lower)) {
    return answer(
      "I can help with local tasks, notes, reminders, saved memories, calculations, time and date, and opening web searches. Try: “add task finish homework”, “note: shopping list”, “remember my favourite colour is blue”, or “calculate 25*4”.",
      "मैं टास्क, नोट्स, रिमाइंडर, सेव की गई यादें, कैलकुलेशन, समय और तारीख में मदद कर सकता हूँ। उदाहरण: “add task homework”, “note: shopping list”, “remember मेरा पसंदीदा रंग नीला है” या “calculate 25*4”।"
    );
  }

  if (/^(what time|time now|time please|समय क्या|अभी समय)/i.test(lower)) {
    return new Date().toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", {
      hour: "numeric", minute: "2-digit", second: "2-digit"
    });
  }

  if (/^(what date|today's date|date today|आज तारीख|आज की तारीख)/i.test(lower)) {
    return new Date().toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
  }

  const calcMatch = text.match(/^(?:calculate|calc|solve)\s+(.+)$/i) ||
    text.match(/^(\d[\d\s.+\-*/()%^]*\d|\d+)$/);

  if (calcMatch) {
    try {
      return answer("Result: ", "उत्तर: ") + calculateExpression(calcMatch[1] || text);
    } catch {
      return answer("I couldn't calculate that expression. Please check it.", "यह गणना नहीं हो पाई। कृपया अभिव्यक्ति जाँचें।");
    }
  }

  const taskMatch = text.match(/^(?:add task|task|todo|टास्क जोड़ो)\s*[:\-]?\s*(.+)$/i);
  if (taskMatch) {
    addTask(taskMatch[1]);
    return answer("Task added: ", "टास्क जोड़ दिया: ") + taskMatch[1];
  }

  if (/^(show|list|my)\s+(my\s+)?tasks|मेरे टास्क/i.test(lower)) {
    showPage("tasks");
    const pending = data.tasks.filter(task => !task.done);
    return pending.length
      ? answer("Your pending tasks:\n", "आपके बाकी टास्क:\n") + pending.map((t, i) => `${i + 1}. ${t.text}`).join("\n")
      : answer("You have no pending tasks.", "आपके कोई बाकी टास्क नहीं हैं।");
  }

  const noteMatch = text.match(/^note\s*:\s*(.+)$/i) || text.match(/^save note\s+(.+)$/i);
  if (noteMatch) {
    addNote(noteMatch[1].slice(0, 60), noteMatch[1]);
    return answer("I saved that as a note.", "मैंने इसे नोट में सेव कर दिया है।");
  }

  if (/show notes|my notes|मेरे नोट्स/i.test(lower)) {
    showPage("notes");
    return answer(`You have ${data.notes.length} saved notes.`, `आपके ${data.notes.length} नोट्स सेव हैं।`);
  }

  const rememberMatch = text.match(/^(?:remember|save memory|याद रखना|याद रखो)\s*[:\-]?\s*(.+)$/i);
  if (rememberMatch) {
    addMemory(rememberMatch[1]);
    return answer("I'll keep that in your local JARVIS memory.", "मैंने इसे JARVIS की लोकल मेमोरी में सेव कर दिया है।");
  }

  if (/what do you remember|show memory|my memory|तुम्हें क्या याद है/i.test(lower)) {
    showPage("memory");
    return data.memories.length
      ? answer("Your saved memories:\n", "आपकी सेव की गई यादें:\n") + data.memories.map((m, i) => `${i + 1}. ${m.text}`).join("\n")
      : answer("You haven't saved any memories yet.", "आपने अभी कोई मेमोरी सेव नहीं की है।");
  }

  if (/open calculator|calculator खोल/i.test(lower)) {
    return answer("Try a calculation such as: calculate 125*8", "ऐसी गणना लिखें: calculate 125*8");
  }

  if (/show reminders|my reminders|रिमाइंडर दिखाओ/i.test(lower)) {
    showPage("reminders");
    return answer(`You have ${data.reminders.length} reminders saved.`, `आपके ${data.reminders.length} रिमाइंडर सेव हैं।`);
  }

  if (/who are you|your name|तुम कौन/i.test(lower)) {
    return answer(
      `I'm ${data.settings.assistantName}, your local personal assistant. This version uses browser-based logic and does not connect to a generative AI model.`,
      `मैं ${data.settings.assistantName} हूँ, आपका लोकल पर्सनल असिस्टेंट। इस वर्जन में ब्राउज़र आधारित लॉजिक है, कोई जनरेटिव AI मॉडल कनेक्ट नहीं है।`
    );
  }

  if (/weather|news|latest|search for|google|मौसम|समाचार/i.test(lower)) {
    const query = text.replace(/^(search for|google)\s*/i, "");
    return searchWeb(query);
  }

  if (/thank you|thanks|धन्यवाद|शुक्रिया/i.test(lower)) {
    return answer("You're welcome!", "आपका स्वागत है!");
  }

  return answer(
    "I'm running in local mode, so I can't generate open-ended AI answers yet. I can manage your notes, tasks, reminders and memories, calculate expressions, tell you the time, or open a web search. Try asking “What can you do?”",
    "मैं अभी लोकल मोड में चल रहा हूँ, इसलिए हर तरह के AI जवाब नहीं बना सकता। मैं आपके नोट्स, टास्क, रिमाइंडर और मेमोरी संभाल सकता हूँ, गणना कर सकता हूँ और वेब सर्च खोल सकता हूँ। “What can you do?” पूछकर कमांड देखें।"
  );
}

async function getReply(text) {
  return localAnswer(text);
}

async function sendCommand() {
  const input = $("command");
  const text = input.value.trim();
  if (!text) return;

  input.value = "";
  input.style.height = "auto";
  showPage("home");
  addMessage("user", text);

  $("sendButton").disabled = true;
  $("sendButton").textContent = "Thinking...";

  try {
    const reply = await getReply(text);
    addMessage("assistant", reply);
  } catch (error) {
    console.error(error);
    addMessage("assistant", answer("Something went wrong. Please try again.", "कुछ गड़बड़ हुई। कृपया फिर कोशिश करें।"));
  } finally {
    $("sendButton").disabled = false;
    $("sendButton").textContent = "Send ↗";
    $("command").focus();
  }
}

/* Speech output is manual. JARVIS never speaks automatically. */

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech output is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = getTextLanguage() === "hi" ? "hi-IN" : "en-IN";
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function setupRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return;

  recognition = new SpeechRecognition();
  recognition.lang = getTextLanguage() === "hi" ? "hi-IN" : "en-IN";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    listening = true;
    $("voiceButton").textContent = "⏹";
    $("voiceStatus").textContent = "Listening... tap the microphone to stop";
  };

  recognition.onresult = event => {
    const transcript = event.results[event.results.length - 1][0].transcript;
    $("command").value = transcript;
    sendCommand();
  };

  recognition.onerror = event => {
    console.warn("Voice input:", event.error);
    $("voiceStatus").textContent = "Voice input error: " + event.error;
  };

  recognition.onend = () => {
    listening = false;
    $("voiceButton").textContent = "🎙";

    if (voiceLoopEnabled && data.settings.continuousVoice) {
      setTimeout(() => {
        if (voiceLoopEnabled && recognition) {
          try { recognition.start(); } catch (error) { console.warn(error); }
        }
      }, 500);
    } else {
      $("voiceStatus").textContent = "Enter to send · Shift + Enter for new line";
    }
  };
}

function startVoice() {
  if (!recognition) {
    alert("Voice input is not supported in this browser. Try a supported version of Chrome.");
    return;
  }

  if (listening) {
    voiceLoopEnabled = false;
    recognition.stop();
    return;
  }

  recognition.lang = getTextLanguage() === "hi" ? "hi-IN" : "en-IN";
  voiceLoopEnabled = data.settings.continuousVoice;
  try {
    recognition.start();
  } catch (error) {
    console.warn(error);
    $("voiceStatus").textContent = "Could not start voice input. Try again.";
  }
}

/* Tasks */

function renderTasks() {
  const list = $("tasksList");
  list.innerHTML = data.tasks.map(task => `
    <div class="item-row ${task.done ? "completed" : ""}">
      <input type="checkbox" data-task-toggle="${escapeHTML(task.id)}" ${task.done ? "checked" : ""} aria-label="Complete task">
      <div class="item-main"><strong>${escapeHTML(task.text)}</strong><small>${formatDate(task.created)}</small></div>
      <button data-task-delete="${escapeHTML(task.id)}" aria-label="Delete task">Delete</button>
    </div>
  `).join("") || '<p class="muted">No tasks yet. Add your first task above.</p>';

  const pending = data.tasks.filter(task => !task.done).length;
  $("taskSummary").textContent = `${pending} pending`;
  $("taskCount").textContent = pending;
}

function toggleTask(id, done) {
  const task = data.tasks.find(item => item.id === id);
  if (!task) return;
  task.done = done;
  persist("tasks");
  renderTasks();
  updateDashboard();
}

function deleteTask(id) {
  data.tasks = data.tasks.filter(task => task.id !== id);
  persist("tasks");
  renderTasks();
  updateDashboard();
}

/* Notes */

function renderNotes() {
  const query = ($("noteSearch").value || "").toLowerCase();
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

  $("noteCount").textContent = data.notes.length;
}

function deleteNote(id) {
  data.notes = data.notes.filter(note => note.id !== id);
  persist("notes");
  renderNotes();
  updateDashboard();
}

/* Reminders */

function renderReminders() {
  $("remindersList").innerHTML = data.reminders
    .slice().sort((a, b) => a.time - b.time)
    .map(reminder => `
      <div class="item-row">
        <div class="item-main">
          <strong>${escapeHTML(reminder.text)}</strong>
          <small>${formatDate(reminder.time)} ${reminder.notified ? "· Alerted" : ""}</small>
        </div>
        <button data-reminder-delete="${escapeHTML(reminder.id)}">Delete</button>
      </div>
    `).join("") || '<p class="muted">No reminders yet.</p>';
}

function deleteReminder(id) {
  data.reminders = data.reminders.filter(item => item.id !== id);
  persist("reminders");
  renderReminders();
  updateDashboard();
}

async function enableNotifications() {
  if (!("Notification" in window)) {
    alert("Notifications are not supported by this browser.");
    return;
  }

  const permission = await Notification.requestPermission();
  alert(permission === "granted" ? "Notifications enabled." : "Notification permission was not granted.");
}

function checkReminders() {
  const now = Date.now();
  if (now - lastReminderCheck < 1000) return;
  lastReminderCheck = now;

  let changed = false;

  data.reminders.forEach(reminder => {
    if (!reminder.notified && reminder.time <= now) {
      reminder.notified = true;
      changed = true;

      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(data.settings.assistantName, { body: reminder.text });
        } catch {
          alert("Reminder: " + reminder.text);
        }
      } else {
        alert("JARVIS reminder: " + reminder.text);
      }
    }
  });

  if (changed) {
    persist("reminders");
    renderReminders();
    updateDashboard();
  }
}

/* Memories */

function renderMemories() {
  $("memoryList").innerHTML = data.memories.map(memory => `
    <div class="item-row">
      <div class="item-main"><strong>${escapeHTML(memory.text)}</strong><small>${formatDate(memory.created)}</small></div>
      <button data-memory-delete="${escapeHTML(memory.id)}">Delete</button>
    </div>
  `).join("") || '<p class="muted">No memories saved yet.</p>';
}

/* Dashboard */

function updateDashboard() {
  const now = new Date();
  $("dashboardTime").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("dashboardDate").textContent = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("chatCount").textContent = data.chats.length;
  $("taskCount").textContent = data.tasks.filter(task => !task.done).length;
  $("noteCount").textContent = data.notes.length;

  const upcoming = data.reminders
    .filter(item => !item.notified)
    .sort((a, b) => a.time - b.time)
    .slice(0, 5);

  $("dashboardReminders").innerHTML = upcoming.map(item => `
    <div class="item-row"><div class="item-main"><strong>${escapeHTML(item.text)}</strong><small>${formatDate(item.time)}</small></div></div>
  `).join("") || '<p class="muted">No upcoming reminders.</p>';
}

/* Backup and restore */

function exportData() {
  const backup = {
    app: "JARVIS",
    version: 7,
    exportedAt: new Date().toISOString(),
    data
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "jarvis-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  URL.revokeObjectURL(url);
}

async function importData(file) {
  if (!file) return;

  try {
    const backup = JSON.parse(await file.text());
    if (!backup || backup.app !== "JARVIS" || !backup.data) {
      throw new Error("This is not a valid JARVIS backup.");
    }

    const incoming = backup.data;
    const arrays = ["chats", "notes", "tasks", "reminders", "memories"];

    for (const key of arrays) {
      if (incoming[key] !== undefined && !Array.isArray(incoming[key])) {
        throw new Error("Invalid backup data: " + key);
      }
    }

    if (!confirm("Restore this backup? Current local data will be replaced.")) return;

    for (const key of arrays) {
      data[key] = incoming[key] || [];
      persist(key);
    }

    data.settings = { ...defaults, ...(incoming.settings || {}) };
    data.theme = incoming.theme === "dark" ? "dark" : "light";
    saveStore(STORE.settings, data.settings);
    saveStore(STORE.theme, data.theme);

    currentChatId = data.chats[0]?.id || null;
    applyTheme();
    refreshAll();
    alert("Backup restored successfully.");
  } catch (error) {
    alert("Could not restore backup: " + error.message);
  } finally {
    $("importFile").value = "";
  }
}

function clearAllData() {
  if (!confirm("Delete all JARVIS chats, tasks, notes, reminders and memories from this browser?")) return;
  Object.values(STORE).forEach(key => localStorage.removeItem(key));
  data = {
    chats: [], notes: [], tasks: [], reminders: [], memories: [],
    settings: { ...defaults }, theme: "light"
  };
  currentChatId = null;
  newChat();
  refreshAll();
  applyTheme();
  alert("Local JARVIS data cleared.");
}

function clearCurrentChat() {
  const chat = getCurrentChat();
  if (!chat) return;
  if (!confirm("Clear this conversation?")) return;
  chat.messages = [];
  chat.title = "New conversation";
  persist("chats");
  renderChat();
  renderHistory();
}

/* Quick actions */

function runQuick(command) {
  $("command").value = command;
  sendCommand();
}

function refreshAll() {
  renderHistory();
  renderChat();
  renderTasks();
  renderNotes();
  renderReminders();
  renderMemories();
  updateDashboard();
  $("assistantName").value = data.settings.assistantName;
  $("defaultLanguage").value = data.settings.language;
  $("continuousVoice").checked = data.settings.continuousVoice;
  $("language").value = data.settings.language;
}

/* Event handlers */

function setupEvents() {
  document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.page));
  });

  $("newChatButton").addEventListener("click", newChat);
  $("themeButton").addEventListener("click", toggleTheme);
  $("menuButton").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("sendButton").addEventListener("click", sendCommand);
  $("voiceButton").addEventListener("click", startVoice);
  $("stopSpeechButton").addEventListener("click", stopSpeaking);
  $("clearChatButton").addEventListener("click", clearCurrentChat);

  $("command").addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendCommand();
    }
  });

  $("command").addEventListener("input", event => {
    event.target.style.height = "auto";
    event.target.style.height = Math.min(event.target.scrollHeight, 130) + "px";
  });

  $("language").addEventListener("change", () => {
    if (recognition) recognition.lang = getTextLanguage() === "hi" ? "hi-IN" : "en-IN";
  });

  $("chat").addEventListener("click", event => {
    const speakId = event.target.dataset.speak;
    const copyId = event.target.dataset.copy;
    const chat = getCurrentChat();
    if (!chat) return;

    if (speakId) {
      const message = chat.messages.find(item => item.id === speakId);
      if (message) speakText(message.text);
    }

    if (copyId) {
      const message = chat.messages.find(item => item.id === copyId);
      if (message) {
        navigator.clipboard?.writeText(message.text)
          .then(() => alert("Copied."))
          .catch(() => alert("Copy is unavailable in this browser."));
      }
    }
  });

  $("historyList").addEventListener("click", event => {
    const button = event.target.closest("[data-chat-id]");
    if (button) openChat(button.dataset.chatId);
  });

  document.querySelectorAll(".quick-card").forEach(button => {
    button.addEventListener("click", () => runQuick(button.dataset.command));
  });

  $("taskForm").addEventListener("submit", event => {
    event.preventDefault();
    const text = $("taskInput").value.trim();
    if (!text) return;
    addTask(text);
    $("taskInput").value = "";
  });

  $("tasksList").addEventListener("change", event => {
    const id = event.target.dataset.taskToggle;
    if (id) toggleTask(id, event.target.checked);
  });

  $("tasksList").addEventListener("click", event => {
    const id = event.target.dataset.taskDelete;
    if (id) deleteTask(id);
  });

  $("noteForm").addEventListener("submit", event => {
    event.preventDefault();
    const title = $("noteTitle").value.trim();
    const content = $("noteText").value.trim();
    if (!title || !content) return;
    addNote(title, content);
    $("noteTitle").value = "";
    $("noteText").value = "";
  });

  $("noteSearch").addEventListener("input", renderNotes);

  $("notesList").addEventListener("click", event => {
    const id = event.target.dataset.noteDelete;
    if (id) deleteNote(id);
  });

  $("reminderForm").addEventListener("submit", event => {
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

  $("remindersList").addEventListener("click", event => {
    const id = event.target.dataset.reminderDelete;
    if (id) deleteReminder(id);
  });

  $("notificationButton").addEventListener("click", enableNotifications);

  $("memoryForm").addEventListener("submit", event => {
    event.preventDefault();
    const value = $("memoryInput").value.trim();
    if (!value) return;
    addMemory(value);
    $("memoryInput").value = "";
  });

  $("memoryList").addEventListener("click", event => {
    const id = event.target.dataset.memoryDelete;
    if (!id) return;
    data.memories = data.memories.filter(item => item.id !== id);
    persist("memories");
    renderMemories();
  });

  $("saveSettingsButton").addEventListener("click", saveSettings);
  $("darkTheme").addEventListener("change", () => {
    data.theme = $("darkTheme").checked ? "dark" : "light";
    saveStore(STORE.theme, data.theme);
    applyTheme();
  });

  $("exportButton").addEventListener("click", exportData);
  $("importFile").addEventListener("change", event => importData(event.target.files[0]));
  $("clearDataButton").addEventListener("click", clearAllData);

  window.addEventListener("beforeunload", () => {
    voiceLoopEnabled = false;
    stopSpeaking();
  });
}

/* PWA installation */

function setupPWA() {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("./service-worker.js")
      .then(() => console.log("JARVIS offline support registered."))
      .catch(error => console.warn("Service worker registration failed:", error));
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    $("installButton").hidden = false;
  });

  $("installButton").addEventListener("click", async () => {
    if (!installPrompt) {
      alert("Open your browser menu and choose Install app or Add to Home screen.");
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $("installButton").hidden = true;
  });
}

function startClock() {
  updateDashboard();
  setInterval(updateDashboard, 30000);
}

function initialize() {
  loadData();
  currentChatId = data.chats[0]?.id || null;
  if (!currentChatId) newChat();

  applyTheme();
  refreshAll();
  setupEvents();
  setupRecognition();
  setupPWA();
  startClock();

  setInterval(checkReminders, 15000);
  checkReminders();
}

document.addEventListener("DOMContentLoaded", initialize);
