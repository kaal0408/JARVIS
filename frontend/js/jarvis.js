
/* ==========================================
   JARVIS 6.0 - LOCAL EDITION
   No external AI API required
========================================== */

const $ = id => document.getElementById(id);

let chats = [];
let notes = [];
let reminders = [];
let activeChatId = null;
let recognition = null;
let isListening = false;
let requestRunning = false;

let settings = {
  assistantName: "JARVIS",
  language: "en",
  continuousVoice: false
};

const hi = () => settings.language === "hi";
const say = (en, hindi) => hi() ? hindi : en;

function readStore(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error("Storage error:", error);
    alert("Device storage is full. Export or delete some data.");
  }
}

/* INITIALIZATION */

function loadData() {
  chats = readStore("jarvis6_chats", []);
  notes = readStore("jarvis6_notes", []);
  reminders = readStore("jarvis6_reminders", []);
  settings = {
    ...settings,
    ...readStore("jarvis6_settings", {})
  };

  if (!Array.isArray(chats)) chats = [];
  if (!Array.isArray(notes)) notes = [];
  if (!Array.isArray(reminders)) reminders = [];

  if (localStorage.getItem("jarvis6_theme") === "dark") {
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
  renderNotes();
  renderReminders();
  updateDashboard();

  checkReminders();
  setInterval(checkReminders, 15000);
  setInterval(updateDashboard, 1000);
}

function saveChats() {
  store("jarvis6_chats", chats);
}

function saveNotes() {
  store("jarvis6_notes", notes);
}

function saveReminders() {
  store("jarvis6_reminders", reminders);
}

/* CHAT MEMORY */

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
  return chats.find(c => c.id === activeChatId);
}

function openChat(id) {
  activeChatId = id;
  renderHistory();
  renderChat();
  showHome();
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

  updateDashboard();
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

  chat.messages.forEach(m => displayMessage(m, false));
  $("chat").scrollTop = $("chat").scrollHeight;
}

function displayMessage(message, scroll = true) {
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
      if (!["https:", "http:"].includes(url.protocol)) return;

      const card = document.createElement("a");
      card.className = "source-card";
      card.href = url.href;
      card.target = "_blank";
      card.rel = "noopener noreferrer";

      const title = document.createElement("strong");
      title.textContent = result.title || "Open result";

      const description = document.createElement("small");
      description.textContent = result.snippet || "";

      card.append(title, description);
      bubble.appendChild(card);
    } catch {}
  });

  $("chat").appendChild(bubble);
  if (scroll) $("chat").scrollTop = $("chat").scrollHeight;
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

  store("jarvis6_settings", settings);
}

$("language").addEventListener("change", e => {
  changeLanguage(e.target.value);
});

/* NAVIGATION */

function hideSections() {
  [
    "homeSection",
    "dashboardSection",
    "notesSection",
    "remindersSection",
    "settingsSection"
  ].forEach(id => $(id).hidden = true);
}

function showHome() {
  hideSections();
  $("homeSection").hidden = false;
}

function showDashboard() {
  hideSections();
  $("dashboardSection").hidden = false;
  updateDashboard();
}

function showNotes() {
  hideSections();
  $("notesSection").hidden = false;
  renderNotes();
}

function showReminders() {
  hideSections();
  $("remindersSection").hidden = false;
  renderReminders();
}

function showSettings() {
  hideSections();
  $("settingsSection").hidden = false;
}

function toggleTheme() {
  document.body.classList.toggle("dark-theme");
  localStorage.setItem(
    "jarvis6_theme",
    document.body.classList.contains("dark-theme") ? "dark" : "light"
  );
}

/* SETTINGS */

function saveSettings() {
  settings.assistantName = $("assistantName").value.trim() || "JARVIS";
  settings.language = $("defaultLanguage").value;
  settings.continuousVoice = $("continuousVoice").checked;

  changeLanguage(settings.language);
  alert(say("Settings saved!", "सेटिंग्स सेव हो गई हैं!"));
}

/* DASHBOARD */

function updateDashboard() {
  const now = new Date();

  $("dashboardTime").textContent =
    now.toLocaleTimeString(hi() ? "hi-IN" : "en-IN");

  $("dashboardDate").textContent =
    now.toLocaleDateString(hi() ? "hi-IN" : "en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });

  $("chatCount").textContent = chats.length;
  $("noteCount").textContent = notes.length;
  $("reminderCount").textContent =
    reminders.filter(r => !r.done).length;
}

/* NOTES */

function saveNote() {
  const title = $("noteTitle").value.trim();
  const text = $("noteText").value.trim();

  if (!text) {
    alert(say("Please write a note first.", "पहले कोई नोट लिखें।"));
    return;
  }

  notes.unshift({
    id: Date.now().toString(),
    title: title || "Untitled note",
    text,
    date: Date.now()
  });

  saveNotes();
  $("noteTitle").value = "";
  $("noteText").value = "";
  renderNotes();
  updateDashboard();
}

function renderNotes() {
  const list = $("notesList");
  if (!list) return;
  list.innerHTML = "";

  if (!notes.length) {
    list.innerHTML = '<div class="empty-state">No notes saved yet.</div>';
    return;
  }

  notes.forEach(note => {
    const item = document.createElement("div");
    item.className = "saved-item";

    const title = document.createElement("h3");
    title.textContent = note.title;

    const text = document.createElement("p");
    text.textContent = note.text;

    const date = document.createElement("small");
    date.textContent = new Date(note.date).toLocaleString();

    const remove = document.createElement("button");
    remove.className = "delete";
    remove.textContent = "Delete";
    remove.onclick = () => deleteNote(note.id);

    item.append(title, text, date, document.createElement("br"), remove);
    list.appendChild(item);
  });
}

function deleteNote(id) {
  notes = notes.filter(n => n.id !== id);
  saveNotes();
  renderNotes();
  updateDashboard();
}

/* REMINDERS */

async function enableNotifications() {
  if (!("Notification" in window)) {
    alert("Notifications are not supported in this browser.");
    return;
  }

  const permission = await Notification.requestPermission();

  alert(permission === "granted"
    ? "Notifications enabled. Keep JARVIS open for reminders."
    : "Notification permission was not granted.");
}

function addReminder() {
  const text = $("reminderText").value.trim();
  const time = new Date($("reminderTime").value).getTime();

  if (!text || !Number.isFinite(time) || time <= Date.now()) {
    alert(say(
      "Enter a reminder and choose a future date and time.",
      "रिमाइंडर लिखें और भविष्य की तारीख व समय चुनें।"
    ));
    return;
  }

  reminders.push({
    id: Date.now().toString(),
    text,
    time,
    done: false
  });

  saveReminders();
  $("reminderText").value = "";
  $("reminderTime").value = "";
  renderReminders();
  updateDashboard();
}

function renderReminders() {
  const list = $("remindersList");
  if (!list) return;
  list.innerHTML = "";

  if (!reminders.length) {
    list.innerHTML = '<div class="empty-state">No reminders yet.</div>';
    return;
  }

  reminders.sort((a, b) => a.time - b.time).forEach(reminder => {
    const item = document.createElement("div");
    item.className = "saved-item";

    const title = document.createElement("h3");
    title.textContent = reminder.text;

    const date = document.createElement("small");
    date.textContent = new Date(reminder.time).toLocaleString();

    const status = document.createElement("p");
    status.textContent = reminder.done ? "Completed" : "Pending";

    const remove = document.createElement("button");
    remove.className = "delete";
    remove.textContent = "Delete";
    remove.onclick = () => deleteReminder(reminder.id);

    item.append(title, date, status, remove);
    list.appendChild(item);
  });
}

function deleteReminder(id) {
  reminders = reminders.filter(r => r.id !== id);
  saveReminders();
  renderReminders();
  updateDashboard();
}

function checkReminders() {
  let changed = false;

  reminders.forEach(reminder => {
    if (!reminder.done && reminder.time <= Date.now()) {
      reminder.done = true;
      changed = true;

      alertReminder(reminder.text);
    }
  });

  if (changed) {
    saveReminders();
    renderReminders();
    updateDashboard();
  }
}

function alertReminder(text) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("JARVIS Reminder", { body: text });
  } else {
    alert("JARVIS Reminder:\n" + text);
  }
}

/* VOICE OUTPUT - NEVER AUTOMATIC */

function speak(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech is not supported in this browser.");
    return;
  }

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = hi() ? "hi-IN" : "en-IN";
  utterance.rate = 1;
  utterance.pitch = 1;

  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

/* VOICE INPUT */

function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input is not supported here. Try Chrome.");
    return;
  }

  if (isListening && recognition) {
    recognition.stop();
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = hi() ? "hi-IN" : "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    $("voiceButton").textContent = "⏹";
    $("voiceButton").classList.add("listening");
  };

  recognition.onresult = event => {
    const transcript = event.results[0][0].transcript;
    $("command").value = transcript;

    if (!settings.continuousVoice) sendCommand();
  };

  recognition.onerror = () => resetVoice();

  recognition.onend = () => {
    resetVoice();
    if (settings.continuousVoice && isListening) {
      isListening = false;
      setTimeout(startVoice, 500);
    }
  };

  try {
    recognition.start();
  } catch (error) {
    console.error(error);
  }
}

function resetVoice() {
  isListening = false;
  $("voiceButton").textContent = "🎙";
  $("voiceButton").classList.remove("listening");
}

/* QUICK ACTIONS */

function runQuick(action) {
  const messages = {
    time: "What time is it?",
    date: "What is today's date?",
    calculator: "Calculate ",
    search: "Search ",
    weather: "Weather in Jaipur"
  };

  $("command").value = messages[action] || "";
  $("command").focus();
}

/* SAFE BASIC CALCULATOR */

function calculate(expression) {
  const cleaned = expression
    .replace(/,/g, "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/%/g, "/100");

  if (!/^[0-9+\-*/().\s]+$/.test(cleaned)) return null;

  try {
    const result = Function('"use strict";return (' + cleaned + ')')();

    if (typeof result !== "number" || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

/* LOCAL CHAT INTELLIGENCE */

function localAnswer(message) {
  const q = message.toLowerCase().trim();
  const name = settings.assistantName;

  if (/^(hi|hello|hey|नमस्ते|हेलो|हाय)[!. ]*$/i.test(q)) {
    return say(
      `Hello! I am ${name}. How can I help you?`,
      `नमस्ते! मैं ${name} हूँ। मैं आपकी क्या सहायता कर सकता हूँ?`
    );
  }

  if (
    q.includes("who are you") || q.includes("your name") ||
    q.includes("तुम कौन") || q.includes("तुम्हारा नाम")
  ) {
    return say(
      `I am ${name}, your personal browser-based assistant.`,
      `मैं ${name} हूँ, आपका व्यक्तिगत डिजिटल सहायक।`
    );
  }

  if (
    q.includes("what can you do") || q.includes("features") ||
    q.includes("क्या कर सकते")
  ) {
    return say(
      "I can manage local notes, reminders, saved conversations, perform calculations, tell time and date, open web searches and respond to built-in questions. I work without an external AI API.",
      "मैं नोट्स, रिमाइंडर और चैट सेव कर सकता हूँ, गणना कर सकता हूँ, समय और तारीख बता सकता हूँ और वेब सर्च खोल सकता हूँ। मुझे बाहरी AI API की जरूरत नहीं है।"
    );
  }

  if (q.includes("how are you") || q.includes("कैसे हो")) {
    return say("I am online and ready to help.", "मैं तैयार हूँ और आपकी सहायता कर सकता हूँ।");
  }

  if (
    q.includes("thank") || q.includes("धन्यवाद") ||
    q.includes("शुक्रिया")
  ) {
    return say("You're welcome!", "आपका स्वागत है!");
  }

  if (
    q.includes("time") || q.includes("समय") ||
    q.includes("date") || q.includes("तारीख")
  ) {
    const now = new Date();
    return say(
      `Current time: ${now.toLocaleTimeString()}\nDate: ${now.toLocaleDateString("en-IN", { dateStyle: "full" })}`,
      `अभी समय: ${now.toLocaleTimeString("hi-IN")}\nतारीख: ${now.toLocaleDateString("hi-IN", { dateStyle: "full" })}`
    );
  }

  if (q.includes("joke") || q.includes("चुटकुला")) {
    const jokes = hi()
      ? ["कंप्यूटर डॉक्टर के पास क्यों गया? उसमें वायरस था!", "किताब उदास क्यों थी? उसके पास बहुत सारी समस्याएँ थीं!"]
      : ["Why did the computer go to the doctor? It had a virus!", "Why was the maths book sad? It had too many problems!"];

    return jokes[Math.floor(Math.random() * jokes.length)];
  }

  if (q.includes("how many notes") || q.includes("मेरे नोट")) {
    return say(
      `You have saved ${notes.length} notes.`,
      `आपके ${notes.length} नोट सेव हैं।`
    );
  }

  if (q.includes("how many reminders") || q.includes("रिमाइंडर कितने")) {
    const count = reminders.filter(r => !r.done).length;
    return say(
      `You have ${count} pending reminders.`,
      `आपके ${count} रिमाइंडर बाकी हैं।`
    );
  }

  // Calculator command
  const calcText = q
    .replace(/^calculate\s*/i, "")
    .replace(/^what is\s*/i, "")
    .replace(/^गणना करो\s*/i, "")
    .trim();

  if (
    /^(calculate|what is|गणना करो)/i.test(q) ||
    /^[\d\s().+\-*/×÷%]+$/.test(calcText)
  ) {
    const result = calculate(calcText);
    if (result !== null) return say(`The answer is ${result}`, `उत्तर है ${result}`);
  }

  // Save note through chat
  if (q.startsWith("note:") || q.startsWith("save note:") || q.startsWith("नोट:")) {
    const text = message.replace(/^(save note:|note:|नोट:)\s*/i, "").trim();

    if (text) {
      notes.unshift({
        id: Date.now().toString(),
        title: text.slice(0, 35),
        text,
        date: Date.now()
      });
      saveNotes();
      renderNotes();
      updateDashboard();
      return say("Your note has been saved on this device.", "आपका नोट इस डिवाइस में सेव हो गया है।");
    }
  }

  // Search memory in previous conversations
  if (
    q.includes("remember what") || q.includes("what did i say") ||
    q.includes("पहले क्या कहा") || q.includes("याद है")
  ) {
    const previous = chats.flatMap(c => c.messages || [])
      .filter(m => m.role === "user")
      .slice(-8)
      .map(m => m.text);

    if (previous.length) {
      return say(
        "Recent things you asked:\n" + previous.join("\n"),
        "आपके हाल के सवाल:\n" + previous.join("\n")
      );
    }
  }

  return null;
}

/* BROWSER SEARCH - NO API */

function searchResult(query, label) {
  return {
    text: say(
      `I can open a web search for: ${query}\nSelect the link below to see current information.`,
      `${query} के लिए वेब सर्च खोलें। वर्तमान जानकारी देखने के लिए नीचे लिंक दबाएँ।`
    ),
    results: [{
      title: label || "Search the web",
      url: "https://www.google.com/search?q=" + encodeURIComponent(query),
      snippet: "Opens your browser search results."
    }]
  };
}

async function getReply(message) {
  const local = localAnswer(message);
  if (local !== null) return local;

  const q = message.toLowerCase();

  if (q.includes("weather") || q.includes("मौसम")) {
    const cityMatch = message.match(/(?:in|at|for|में)\s+([\p{L}\s-]+)$/iu);
    const city = cityMatch ? cityMatch[1].trim() : "your city";

    return searchResult(
      `weather ${city}`,
      say("Search current weather", "मौसम की जानकारी खोजें")
    );
  }

  if (q.includes("news") || q.includes("खबर") || q.includes("समाचार")) {
    return searchResult(
      hi() ? "आज की ताज़ा खबरें भारत" : "latest news today",
      say("Read latest news", "ताज़ा खबरें पढ़ें")
    );
  }

  const query = message
    .replace(/^(search|find|सर्च|खोजो)\s*/i, "")
    .trim();

  return searchResult(query, say("Open web search", "वेब सर्च खोलें"));
}

/* SEND */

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
    const reply = await getReply(message);
    const loader = $("jarvisLoading");
    if (loader) loader.remove();

    if (typeof reply === "object") {
      addChat("assistant", reply.text, reply.results || []);
    } else {
      addChat("assistant", reply);
    }
  } catch (error) {
    console.error(error);
    const loader = $("jarvisLoading");
    if (loader) loader.remove();
    addChat("assistant", say("Sorry, something went wrong.", "क्षमा करें, कुछ समस्या हुई।"));
  } finally {
    requestRunning = false;
    $("sendButton").disabled = false;
    input.focus();
  }
}

$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    sendCommand();
  }
});

/* EXPORT AND DELETE */

function exportData() {
  const data = {
    version: "6.0",
    exportedAt: new Date().toISOString(),
    chats,
    notes,
    reminders,
    settings
  };

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "jarvis-6-backup.json";
  link.click();
  URL.revokeObjectURL(url);
}

function clearAllChats() {
  if (!confirm("Delete all conversations?")) return;
  chats = [];
  saveChats();
  newChat();
}

function clearAllData() {
  if (!confirm("This deletes all JARVIS chats, notes, reminders and settings. Continue?")) return;

  [
    "jarvis6_chats",
    "jarvis6_notes",
    "jarvis6_reminders",
    "jarvis6_settings"
  ].forEach(key => localStorage.removeItem(key));

  chats = [];
  notes = [];
  reminders = [];
  settings = {
    assistantName: "JARVIS",
    language: "en",
    continuousVoice: false
  };

  loadData();
  alert("JARVIS data has been reset.");
}

/* START */

document.addEventListener("DOMContentLoaded", loadData);
