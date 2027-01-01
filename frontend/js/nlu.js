"use strict";

/*
 * JARVIS bilingual intent and entity parser.
 * Lightweight deterministic understanding runs before the local language model.
 * It does not make network requests or replace the existing command handlers.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.JARVIS_NLU = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function clean(value) {
    return String(value || "").trim().replace(/[؟?!.,;:]+$/g, "").replace(/\\s+/g, " ");
  }

  function extractCity(source) {
    let value = clean(source);
    const inMatch = value.match(/\\b(?:in|for|at)\\s+(.+)$/i);
    if (inMatch) value = inMatch[1];
    else {
      const hindiSuffix = value.match(/^(.+?)\\s+(?:का|की|में)\\s*मौसम$/i);
      if (hindiSuffix) value = hindiSuffix[1];
      else value = value
        .replace(/^(?:please\\s+)?(?:what(?:'s| is)\\s+)?(?:the\\s+)?/i, "")
        .replace(/^(?:weather|whether|wheather|wether|forecast|temperature)\\s*/i, "")
        .replace(/^(?:मौसम|तापमान)\\s*/i, "")
        .replace(/\\b(?:weather|forecast|temperature|today|tomorrow|now|right now)\\b/gi, "")
        .replace(/^(?:का|की|में)\\s*/i, "");
    }
    value = clean(value).replace(/\\b(?:weather|forecast|today|tomorrow|now|please)\\b/gi, "").trim();
    return value && !/^(weather|forecast|today|tomorrow|now|मौसम|तापमान)$/i.test(value) ? value : "";
  }

  function parse(input) {
    const text = clean(input);
    const lower = text.toLowerCase();
    const result = { intent: "chat", confidence: 0.35, entities: {} };
    if (!text) return { intent: "empty", confidence: 1, entities: {} };

    if (/\\b(weather|whether|wheather|wether|forecast|temperature)\\b|मौसम|तापमान/i.test(text)) {
      result.intent = "weather";
      result.confidence = 0.96;
      result.entities.city = extractCity(text);
    } else if (/\\b(news|headlines|breaking news|current affairs)\\b|समाचार|खबरें|खबर|ताज़ा खबर/i.test(text)) {
      result.intent = "news";
      result.confidence = 0.95;
      result.entities.query = clean(text
        .replace(/\\b(latest|breaking|top|headlines|news|today|show|give me|what is|the|about|on|of|for)\\b/gi, "")
        .replace(/^(समाचार|खबरें|खबर|ताज़ा खबरें|आज की खबरें)\\s*/i, ""));
    } else if (/^(?:what time|time now|time please|time|समय क्या|अभी समय|कितने बजे)/i.test(text)) {
      result.intent = "time"; result.confidence = 0.98;
    } else if (/^(?:what date|today'?s date|date today|date|आज तारीख|आज की तारीख)/i.test(text)) {
      result.intent = "date"; result.confidence = 0.98;
    } else if (/^(?:add task|add a task|task|todo|टास्क जोड़ो|काम जोड़ो)\\b/i.test(text)) {
      result.intent = "task_add"; result.confidence = 0.94;
      result.entities.text = clean(text.replace(/^(?:add task|add a task|task|todo|टास्क जोड़ो|काम जोड़ो)\\s*[:\\-]?\\s*/i, ""));
    } else if (/^(?:note\\s*:|save note\\b|नोट लिखो|नोट सेव करो)/i.test(text)) {
      result.intent = "note_save"; result.confidence = 0.94;
      result.entities.text = clean(text.replace(/^(?:note\\s*:|save note|नोट लिखो|नोट सेव करो)\\s*/i, ""));
    } else if (/^(?:remember|save memory|याद रखना|याद रखो)\\b/i.test(text)) {
      result.intent = "memory_save"; result.confidence = 0.96;
      result.entities.text = clean(text.replace(/^(?:remember|save memory|याद रखना|याद रखो)\\s*[:\\-]?\\s*/i, ""));
    } else if (/^(?:search for|google|web search|खोजो)\\s*/i.test(text)) {
      result.intent = "search"; result.confidence = 0.92;
      result.entities.query = clean(text.replace(/^(?:search for|google|web search|खोजो)\\s*/i, ""));
    } else if (/^(?:hi|hello|hey|namaste|नमस्ते|हेलो)\\b/i.test(text)) {
      result.intent = "greeting"; result.confidence = 0.99;
    } else if (/^(?:help|commands|what can you do|मदद|क्या कर सकते)/i.test(text)) {
      result.intent = "help"; result.confidence = 0.97;
    } else if (/\\bcalendar\\b/i.test(text) && /\\b(html|make|create|build|generate|design|show|write)\\b/i.test(text)) {
      result.intent = "calendar_html"; result.confidence = 0.97;
    }
    return result;
  }

  return { parse, extractCity, version: "1.0.0" };
});
