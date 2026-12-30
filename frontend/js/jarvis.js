
"use strict";

/* JARVIS 7.1 - Reliable local assistant. No AI API required. */

const $ = id => document.getElementById(id);
const KEY = "jarvis71_data";

const defaults = {
  chats: [],
  tasks: [],
  notes: [],
  reminders: [],
  memories: [],
  settings: { name: "JARVIS", language: "en", continuousVoice: false },
  theme: "light"
};

let data = loadData();
let currentChat = null;
let recognition = null;
let listening = false;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved ? { ...defaults, ...saved,
      settings: { ...defaults.settings, ...(saved.settings || {}) }
    } : structuredClone(defaults);
  } catch {
    return structuredClone(defaults);
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (error) {
    console.error(error);
    alert("Storage is full. Please export your backup.");
  }
}

function id() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function safe(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function lang() {
  return $("language")?.value || data.settings.language || "en";
}

function say(en, hi) {
  return lang() === "hi" ? hi : en;
}

function getChat() {
  return data.chats.find(c => c.id === currentChat);
}

function newChat() {
  const chat = { id: id(), title: "New conversation", messages: [] };
  data.chats.unshift(chat);
  currentChat = chat.id;
  save();
  renderAll();
  showPage("home");
  $("command")?.focus();
}

function addMessage(role, text) {
  let chat = getChat();
  if (!chat) {
    newChat();
    chat = getChat();
  }

  chat.messages.push({ id: id(), role, text: String(text) });
  if (chat.messages.length === 1 && role === "user") {
    chat.title = String(text).slice(0, 32);
  }
  save();
  renderChat();
  renderHistory();
  updateDashboard();
}

function renderChat() {
  const chat = getChat();
  if (!chat || !chat.messages.length) {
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

  $("chat").innerHTML = chat.messages.map(m => `
    <div class="message ${m.role === "user" ? "user-message" : "assistant-message"}">
      <div class="avatar">${m.role === "user" ? "U" : "J"}</div>
      <div class="message-content">
        <div class="message-name">${m.role === "user" ? "YOU" : safe(data.settings.name)}</div>
        <div class="message-bubble">${safe(m.text).replace(/\n/g, "<br>")}</div>
        ${m.role === "assistant" ? `
          <div class="message-tools">
            <button data-speak="${safe(m.id)}">🔊 Speak</button>
            <button data-copy="${safe(m.id)}">Copy</button>
          </div>` : ""}
      </div>
    </div>
  `).join("");

  $("chat").scrollTop = $("chat").scrollHeight;
}

function renderHistory() {
  $("historyList").innerHTML = data.chats.slice(0, 25).map(c => `
    <button class="history-item ${c.id === currentChat ? "active" : ""}"
      data-chat-id="${safe(c.id)}">${safe(c.title)}</button>
  `).join("") || "<p>No conversations yet.</p>";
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

  Object.entries(pages).forEach(([name, section]) => {
    $(section)?.classList.toggle("active-page", name === page);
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
  $("sidebar")?.classList.remove("open");
  if (page === "dashboard") updateDashboard();
}

function calculate(source) {
  const input = source.replace(/\s/g, "").replace(/×/g, "*").replace(/÷/g, "/");
  if (!input || !/^[0-9+\-*/().%]+$/.test(input)) {
    throw new Error("Invalid expression");
  }

  let pos = 0;

  function expression() {
    let value = term();
    while (input[pos] === "+" || input[pos] === "-") {
      const op = input[pos++];
      const next = term();
      value = op === "+" ? value + next : value - next;
    }
    return value;
  }

  function term() {
    let value = factor();
    while (["*", "/", "%"].includes(input[pos])) {
      const op = input[pos++];
      const next = factor();
      if ((op === "/" || op === "%") && next === 0) {
        throw new Error("Divide by zero");
      }
      value = op === "*" ? value * next :
              op === "/" ? value / next : value % next;
    }
    return value;
  }

  function factor() {
    if (input[pos] === "+") {
      pos++;
      return factor();
    }
    if (input[pos] === "-") {
      pos++;
      return -factor();
    }
    if (input[pos] === "(") {
      pos++;
      const value = expression();
      if (input[pos++] !== ")") throw new Error("Missing bracket");
      return value;
    }

    const start = pos;
    while (/[0-9.]/.test(input[pos] || "")) pos++;
    if (start === pos) throw new Error("Invalid number");
    return Number(input.slice(start, pos));
  }

  const result = expression();
  if (pos !== input.length || !Number.isFinite(result)) {
    throw new Error("Invalid calculation");
  }
  return Number(result.toFixed(8));
}

function addTask(text) {
  data.tasks.unshift({ id: id(), text, done: false, created: Date.now() });
  save();
  renderTasks();
  updateDashboard();
}

function renderTasks() {
  $("tasksList").innerHTML = data.tasks.map(t => `
    <div class="item-row ${t.done ? "completed" : ""}">
      <input type="checkbox" data-task-toggle="${t.id}" ${t.done ? "checked" : ""}>
      <div class="item-main"><strong>${safe(t.text)}</strong></div>
      <button data-task-delete="${t.id}">Delete</button>
    </div>
  `).join("") || "<p>No tasks yet. Add your first task above.</p>";

  $("taskSummary").textContent = data.tasks.filter(t => !t.done).length + " pending";
  $("taskCount").textContent = data.tasks.filter(t => !t.done).length;
}

function renderNotes() {
  const query = ($("noteSearch")?.value || "").toLowerCase();
  $("notesList").innerHTML = data.notes.filter(n =>
    (n.title + " " + n.content).toLowerCase().includes(query)
  ).map(n => `
    <div class="item-row">
      <div class="item-main"><strong>${safe(n.title)}</strong><small>${safe(n.content)}</small></div>
      <button data-note-delete="${n.id}">Delete</button>
    </div>
  `).join("") || "<p>No notes saved.</p>";

  $("noteCount").textContent = data.notes.length;
}

function renderReminders() {
  $("remindersList").innerHTML = data.reminders.map(r => `
    <div class="item-row">
      <div class="item-main"><strong>${safe(r.text)}</strong>
      <small>${new Date(r.time).toLocaleString()}</small></div>
      <button data-reminder-delete="${r.id}">Delete</button>
    </div>
  `).join("") || "<p>No reminders yet.</p>";
}

function renderMemories() {
  $("memoryList").innerHTML = data.memories.map(m => `
    <div class="item-row">
      <div class="item-main"><strong>${safe(m.text)}</strong></div>
      <button data-memory-delete="${m.id}">Delete</button>
    </div>
  `).join("") || "<p>No memories saved.</p>";
}

function updateDashboard() {
  const now = new Date();
  $("dashboardTime").textContent = now.toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit"
  });
  $("dashboardDate").textContent = now.toLocaleDateString([], {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
  $("chatCount").textContent = data.chats.length;
  $("taskCount").textContent = data.tasks.filter(t => !t.done).length;
  $("noteCount").textContent = data.notes.length;

  $("dashboardReminders").innerHTML = data.reminders
    .filter(r => r.time > Date.now())
    .sort((a, b) => a.time - b.time)
    .slice(0, 5)
    .map(r => `<div class="item-row"><strong>${safe(r.text)}</strong>
      <small>${new Date(r.time).toLocaleString()}</small></div>`)
    .join("") || "<p>No upcoming reminders.</p>";
}

function renderAll() {
  renderHistory();
  renderChat();
  renderTasks();
  renderNotes();
  renderReminders();
  renderMemories();
  updateDashboard();

  $("assistantName").value = data.settings.name;
  $("defaultLanguage").value = data.settings.language;
  $("continuousVoice").checked = data.settings.continuousVoice;
  $("language").value = data.settings.language;
  applyTheme();
}

function applyTheme() {
  document.body.classList.toggle("dark", data.theme === "dark");
  $("darkTheme").checked = data.theme === "dark";
  $("themeButton").textContent = data.theme === "dark" ? "☀" : "☾";
}

function toggleTheme() {
  data.theme = data.theme === "dark" ? "light" : "dark";
  save();
  applyTheme();
}

function searchWeb(query) {
  const url = "https://www.google.com/search?q=" + encodeURIComponent(query);
  const tab = window.open(url, "_blank");
  if (!tab) {
    $("statusText").textContent = "Allow pop-ups to open web search.";
  }
  return say("I opened a web search for: " + query,
             "मैंने इस विषय पर वेब सर्च खोला: " + query);
}

function localAnswer(raw) {
  const text = raw.trim();
  const lower = text.toLowerCase();

  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो)/i.test(lower)) {
    return say("Hello! I'm " + data.settings.name + ". How can I help?",
               "नमस्ते! मैं " + data.settings.name + " हूँ। बताइए, क्या मदद करूँ?");
  }

  if (/what can you do|help|commands|क्या कर सकते|मदद/i.test(lower)) {
    return say(
      "Here is what I can do:\n\n• Tell time and date\n• Calculate maths\n• Add and view tasks\n• Save notes\n• Save personal memories\n• Create reminders\n• Search Google\n• Speak answers when you tap Speak\n\nTry: calculate 25*4, add task Study, note: Buy milk, or remember my favourite colour is blue.",
      "मैं ये काम कर सकता हूँ:\n\n• समय और तारीख बताना\n• गणना करना\n• टास्क जोड़ना\n• नोट्स सेव करना\n• यादें सेव करना\n• रिमाइंडर बनाना\n• Google पर सर्च करना\n• Speak बटन से जवाब सुनाना\n\nउदाहरण: calculate 25*4 या add task पढ़ाई"
    );
  }

  if (/^(what time|time now|time please|समय क्या|अभी समय)/i.test(lower)) {
    return new Date().toLocaleTimeString(lang() === "hi" ? "hi-IN" : "en-IN");
  }

  if (/^(what date|today|date today|आज तारीख|आज की तारीख)/i.test(lower)) {
    return new Date().toLocaleDateString(lang() === "hi" ? "hi-IN" : "en-IN", {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
  }

  const calc = text.match(/^(?:calculate|calc|solve)\s+(.+)$/i);
  if (calc || /^[0-9][0-9+\-*/().% ×÷\s]*$/.test(text)) {
    try {
      return say("Result: ", "उत्तर: ") + calculate(calc ? calc[1] : text);
    } catch {
      return say("Please check the calculation.", "कृपया गणना जाँचें।");
    }
  }

  const task = text.match(/^(?:add task|task|todo|टास्क जोड़ो)\s*[:\-]?\s*(.+)$/i);
  if (task) {
    addTask(task[1]);
    return say("Task added: ", "टास्क जोड़ दिया: ") + task[1];
  }

  if (/show tasks|my tasks|मेरे टास्क/i.test(lower)) {
    showPage("tasks");
    const pending = data.tasks.filter(t => !t.done);
    return pending.length
      ? pending.map((t, i) => (i + 1) + ". " + t.text).join("\n")
      : say("No pending tasks.", "कोई बाकी टास्क नहीं है।");
  }

  const note = text.match(/^(?:note|save note)\s*:\s*(.+)$/i);
  if (note) {
    data.notes.unshift({ id: id(), title: note[1].slice(0, 50), content: note[1] });
    save();
    renderNotes();
    return say("Note saved.", "नोट सेव हो गया।");
  }

  const memory = text.match(/^(?:remember|save memory|याद रखना|याद रखो)\s*[:\-]?\s*(.+)$/i);
  if (memory) {
    data.memories.unshift({ id: id(), text: memory[1] });
    save();
    renderMemories();
    return say("Saved in your local memory.", "आपकी लोकल मेमोरी में सेव कर दिया।");
  }

  if (/show notes|my notes|मेरे नोट्स/i.test(lower)) {
    showPage("notes");
    return say("You have " + data.notes.length + " saved notes.",
               "आपके " + data.notes.length + " नोट्स सेव हैं।");
  }

  if (/show memory|my memory|तुम्हें क्या याद/i.test(lower)) {
    showPage("memory");
    return data.memories.map(m => m.text).join("\n") ||
      say("No memories saved yet.", "अभी कोई मेमोरी सेव नहीं है।");
  }

  if (/show reminders|my reminders|रिमाइंडर/i.test(lower)) {
    showPage("reminders");
    return say("You have " + data.reminders.length + " reminders.",
               "आपके " + data.reminders.length + " रिमाइंडर हैं।");
  }

  if (/open calculator|calculator/i.test(lower)) {
    return say("Type a calculation, for example: calculate 125*8",
               "गणना लिखें, उदाहरण: calculate 125*8");
  }

  if (/weather|news|latest|search for|google|मौसम|समाचार/i.test(lower)) {
    return searchWeb(text.replace(/^(search for|google)\s*/i, ""));
  }

  if (/who are you|your name|तुम कौन/i.test(lower)) {
    return say("I'm " + data.settings.name + ", a local browser assistant. I don't use an AI API.",
               "मैं " + data.settings.name + " हूँ। मैं ब्राउज़र में चलता हूँ और AI API इस्तेमाल नहीं करता।");
  }

  if (/thank you|thanks|धन्यवाद|शुक्रिया/i.test(lower)) {
    return say("You're welcome!", "आपका स्वागत है!");
  }

  return say(
    "I'm in offline local mode. I can manage tasks, notes, reminders and memories, calculate, tell the time, and open web searches. For open-ended AI answers, an AI model or API would be required.",
    "मैं लोकल मोड में हूँ। मैं टास्क, नोट्स, रिमाइंडर, मेमोरी, गणना और वेब सर्च कर सकता हूँ। सामान्य AI जवाबों के लिए AI मॉडल या API की जरूरत होगी।"
  );
}

function sendCommand() {
  const input = $("command");
  const text = input.value.trim();
  if (!text) return;

  input.value = "";
  input.style.height = "auto";
  showPage("home");
  addMessage("user", text);

  $("sendButton").disabled = true;
  $("sendButton").textContent = "Please wait...";

  try {
    const reply = localAnswer(text);
    addMessage("assistant", reply);
  } catch (error) {
    console.error("JARVIS error:", error);
    addMessage("assistant", "Something went wrong. Please try again.");
  }

  $("sendButton").disabled = false;
  $("sendButton").textContent = "Send ↗";
  input.focus();
}

function speak(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech is not supported in this browser.");
    return;
  }
  speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = lang() === "hi" ? "hi-IN" : "en-IN";
  speechSynthesis.speak(voice);
}

function setupVoice() {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) return;

  recognition = new Speech();
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    listening = true;
    $("voiceButton").textContent = "⏹";
    $("voiceStatus").textContent = "Listening...";
  };

  recognition.onresult = event => {
    $("command").value = event.results[0][0].transcript;
    sendCommand();
  };

  recognition.onerror = event => {
    $("voiceStatus").textContent = "Voice error: " + event.error;
  };

  recognition.onend = () => {
    listening = false;
    $("voiceButton").textContent = "🎙";
    $("voiceStatus").textContent = "Enter to send · Shift + Enter for new line";
  };
}

function startVoice() {
  if (!recognition) {
    alert("Voice input is not supported. Try Chrome.");
    return;
  }
  if (listening) {
    recognition.stop();
    return;
  }
  recognition.lang = lang() === "hi" ? "hi-IN" : "en-IN";
  try { recognition.start(); } catch (e) { console.warn(e); }
}

function setupEvents() {
  document.querySelectorAll(".nav-btn").forEach(b =>
    b.addEventListener("click", () => showPage(b.dataset.page))
  );

  document.querySelectorAll(".quick-card").forEach(b =>
    b.addEventListener("click", () => {
      $("command").value = b.dataset.command || "What can you do?";
      sendCommand();
    })
  );

  $("sendButton").addEventListener("click", sendCommand);
  $("command").addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendCommand();
    }
  });

  $("command").addEventListener("input", e => {
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 130) + "px";
  });

  $("newChatButton").addEventListener("click", newChat);
  $("themeButton").addEventListener("click", toggleTheme);
  $("menuButton").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("voiceButton").addEventListener("click", startVoice);
  $("stopSpeechButton").addEventListener("click", () => speechSynthesis.cancel());

  $("clearChatButton").addEventListener("click", () => {
    const chat = getChat();
    if (chat && confirm("Clear this conversation?")) {
      chat.messages = [];
      chat.title = "New conversation";
      save();
      renderChat();
      renderHistory();
    }
  });

  $("historyList").addEventListener("click", e => {
    const button = e.target.closest("[data-chat-id]");
    if (button) {
      currentChat = button.dataset.chatId;
      renderChat();
      renderHistory();
      showPage("home");
    }
  });

  $("chat").addEventListener("click", e => {
    const speakId = e.target.dataset.speak;
    const copyId = e.target.dataset.copy;
    const chat = getChat();
    const message = chat?.messages.find(m => m.id === (speakId || copyId));
    if (!message) return;
    if (speakId) speak(message.text);
    if (copyId && navigator.clipboard) {
      navigator.clipboard.writeText(message.text).then(() => alert("Copied."));
    }
  });

  $("taskForm").addEventListener("submit", e => {
    e.preventDefault();
    const input = $("taskInput");
    if (input.value.trim()) addTask(input.value.trim());
    input.value = "";
  });

  $("tasksList").addEventListener("change", e => {
    const t = data.tasks.find(x => x.id === e.target.dataset.taskToggle);
    if (t) { t.done = e.target.checked; save(); renderTasks(); updateDashboard(); }
  });

  $("tasksList").addEventListener("click", e => {
    const id = e.target.dataset.taskDelete;
    if (id) { data.tasks = data.tasks.filter(t => t.id !== id); save(); renderTasks(); updateDashboard(); }
  });

  $("noteForm").addEventListener("submit", e => {
    e.preventDefault();
    const title = $("noteTitle").value.trim();
    const content = $("noteText").value.trim();
    if (!title || !content) return;
    data.notes.unshift({ id: id(), title, content });
    save(); renderNotes(); updateDashboard();
    $("noteTitle").value = "";
    $("noteText").value = "";
  });

  $("noteSearch").addEventListener("input", renderNotes);
  $("notesList").addEventListener("click", e => {
    const id = e.target.dataset.noteDelete;
    if (id) { data.notes = data.notes.filter(n => n.id !== id); save(); renderNotes(); updateDashboard(); }
  });

  $("reminderForm").addEventListener("submit", e => {
    e.preventDefault();
    const text = $("reminderText").value.trim();
    const time = new Date($("reminderTime").value).getTime();
    if (!text || !Number.isFinite(time) || time <= Date.now()) {
      alert("Choose a future date and time.");
      return;
    }
    data.reminders.push({ id: id(), text, time });
    save(); renderReminders(); updateDashboard();
    $("reminderText").value = "";
    $("reminderTime").value = "";
  });

  $("remindersList").addEventListener("click", e => {
    const id = e.target.dataset.reminderDelete;
    if (id) { data.reminders = data.reminders.filter(r => r.id !== id); save(); renderReminders(); updateDashboard(); }
  });

  $("notificationButton").addEventListener("click", async () => {
    if (!("Notification" in window)) return alert("Notifications not supported.");
    const permission = await Notification.requestPermission();
    alert("Notification permission: " + permission);
  });

  $("memoryForm").addEventListener("submit", e => {
    e.preventDefault();
    const input = $("memoryInput");
    if (!input.value.trim()) return;
    data.memories.unshift({ id: id(), text: input.value.trim() });
    save(); renderMemories(); input.value = "";
  });

  $("memoryList").addEventListener("click", e => {
    const id = e.target.dataset.memoryDelete;
    if (id) { data.memories = data.memories.filter(m => m.id !== id); save(); renderMemories(); }
  });

  $("themeButton").addEventListener("click", toggleTheme);
  $("darkTheme").addEventListener("change", e => {
    data.theme = e.target.checked ? "dark" : "light";
    save(); applyTheme();
  });

  $("saveSettingsButton").addEventListener("click", () => {
    data.settings.name = $("assistantName").value.trim() || "JARVIS";
    data.settings.language = $("defaultLanguage").value;
    data.settings.continuousVoice = $("continuousVoice").checked;
    $("language").value = data.settings.language;
    save();
    alert("Settings saved.");
  });

  $("language").addEventListener("change", e => {
    data.settings.language = e.target.value;
    $("defaultLanguage").value = e.target.value;
    save();
  });

  $("exportButton").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jarvis-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("importFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const incoming = JSON.parse(await file.text());
      if (!incoming || !Array.isArray(incoming.chats)) throw new Error("Invalid backup");
      if (confirm("Replace current JARVIS data with this backup?")) {
        data = { ...defaults, ...incoming,
          settings: { ...defaults.settings, ...(incoming.settings || {}) }
        };
        save();
        currentChat = data.chats[0]?.id || null;
        renderAll();
        alert("Backup restored.");
      }
    } catch {
      alert("Invalid backup file.");
    }
    e.target.value = "";
  });

  $("clearDataButton").addEventListener("click", () => {
    if (!confirm("Delete all JARVIS data from this browser?")) return;
    localStorage.removeItem(KEY);
    data = structuredClone(defaults);
    currentChat = null;
    newChat();
    renderAll();
  });

  $("installButton").addEventListener("click", () => {
    alert("Open Chrome menu and choose Add to Home screen or Install app.");
  });
}

function checkReminders() {
  data.reminders.forEach(r => {
    if (!r.done && !r.alerted && r.time <= Date.now()) {
      r.alerted = true;
      save();
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(data.settings.name, { body: r.text });
      } else {
        alert("JARVIS reminder: " + r.text);
      }
    }
  });
}

function initialize() {
  if (!data.chats.length) {
    const chat = { id: id(), title: "New conversation", messages: [] };
    data.chats.push(chat);
  }
  currentChat = data.chats[0].id;
  setupEvents();
  setupVoice();
  renderAll();
  setInterval(() => {
    updateDashboard();
    checkReminders();
  }, 15000);

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("./service-worker.js").catch(console.warn);
  }
}

document.addEventListener("DOMContentLoaded", initialize);
