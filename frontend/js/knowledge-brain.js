/* JARVIS Knowledge Brain
 * Browser-local document library and extractive retrieval. No API key or server upload.
 */
(() => {
  "use strict";
  const DB_NAME = "jarvis-knowledge-brain";
  const DB_VERSION = 1;
  const STORE_NAME = "documents";
  const $ = id => document.getElementById(id);
  let dbPromise;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("name", "name", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open local knowledge storage."));
    });
    return dbPromise;
  }

  async function storeDocument(document) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(document);
      tx.oncomplete = () => resolve(document);
      tx.onerror = () => reject(tx.error || new Error("Could not save document."));
      tx.onabort = () => reject(tx.error || new Error("Document save was cancelled."));
    });
  }

  async function getDocuments() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error("Could not read the knowledge library."));
    });
  }

  async function deleteDocument(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Could not remove document."));
    });
  }

  function makeId() {
    return "kb-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  }

  function setStatus(message, isError = false) {
    const status = $("knowledgeStatus");
    if (!status) return;
    status.textContent = message;
    status.dataset.state = isError ? "error" : "ready";
  }

  function loadPdfLibrary() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (window.__jarvisPdfLoading) return window.__jarvisPdfLoading;
    window.__jarvisPdfLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      script.onload = () => {
        if (!window.pdfjsLib) return reject(new Error("PDF reader did not initialize."));
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(window.pdfjsLib);
      };
      script.onerror = () => reject(new Error("PDF reader could not load. Check your internet connection and try again."));
      document.head.appendChild(script);
    });
    return window.__jarvisPdfLoading;
  }

  async function extractPDF(file) {
    const pdfjs = await loadPdfLibrary();
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push("[Page " + pageNumber + "]\n" + content.items.map(item => item.str || "").join(" "));
    }
    return pages.join("\n\n").trim();
  }

  async function importFiles(files) {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    const supported = selected.filter(file => /\.(pdf|txt|md|markdown|json|csv)$/i.test(file.name));
    if (!supported.length) {
      setStatus("Choose PDF, TXT, Markdown, JSON or CSV files.", true);
      return;
    }
    const button = $("knowledgeImportButton");
    if (button) button.disabled = true;
    let added = 0;
    try {
      for (const file of supported) {
        setStatus("Reading " + file.name + "…");
        if (file.size > 20 * 1024 * 1024) {
          setStatus(file.name + " is larger than 20 MB and was skipped.", true);
          continue;
        }
        const text = /\.pdf$/i.test(file.name) ? await extractPDF(file) : await file.text();
        const cleanText = String(text || "").replace(/\u0000/g, "").trim();
        if (!cleanText) {
          setStatus(file.name + " contains no extractable text. Scanned PDFs may need OCR first.", true);
          continue;
        }
        await storeDocument({
          id: makeId(), name: file.name, type: file.type || "text/plain",
          size: file.size, text: cleanText.slice(0, 1500000), addedAt: Date.now()
        });
        added++;
      }
      await renderLibrary();
      setStatus(added + " document" + (added === 1 ? "" : "s") + " added to your private browser library.");
    } catch (error) {
      console.error("JARVIS Knowledge Brain import error:", error);
      setStatus(error.message || "Could not import the selected files.", true);
    } finally {
      if (button) button.disabled = false;
      if ($("knowledgeFiles")) $("knowledgeFiles").value = "";
    }
  }

  const STOP_WORDS = new Set([
    "the","and","for","with","that","this","from","are","was","were","have","has",
    "had","you","your","what","when","where","which","who","why","how","can","could",
    "would","should","into","about","than","then","them","they","their","there",
    "में","का","की","के","और","है","हैं","था","थी","थे","को","से","पर","यह","वह",
    "क्या","कब","कहाँ","कैसे","क्यों","मुझे","आप","तुम","एक","भी","तो"
  ]);

  function tokenize(value) {
    return String(value || "").normalize("NFKC").toLocaleLowerCase()
      .replace(/[^\\p{L}\\p{N}\\s]/gu, " ")
      .split(/\\s+/)
      .filter(word => word.length > 1 && !STOP_WORDS.has(word));
  }

  // Split by source page first, then create bounded chunks with small overlap.
  // The page label stays attached to each chunk so citations remain traceable.
  function splitPassages(text) {
    const pages = String(text || "").split(/(?=\\[Page \\d+\\])/g);
    const passages = [];
    for (const rawPage of pages) {
      const pageMatch = rawPage.match(/^\\[Page (\\d+)\\]/);
      const page = pageMatch ? pageMatch[1] : null;
      const body = rawPage.replace(/^\\[Page \\d+\\]\\s*/, "").trim();
      if (!body) continue;
      const paragraphs = body.split(/\\n\\s*\\n/).map(part => part.trim()).filter(Boolean);
      let current = "";
      for (const paragraph of paragraphs) {
        const pieces = paragraph.match(/[\\s\\S]{1,850}(?:\\s|$)/g) || [paragraph];
        for (const piece of pieces) {
          const part = piece.trim();
          if (!part) continue;
          if (current && current.length + part.length + 1 > 950) {
            passages.push({ text: current, page });
            const overlap = current.slice(-140);
            current = overlap + " " + part;
          } else {
            current += (current ? " " : "") + part;
          }
        }
      }
      if (current) passages.push({ text: current, page });
    }
    return passages;
  }

  function findRelevant(question, documents) {
    const queryTerms = [...new Set(tokenize(question))];
    if (!queryTerms.length || !documents.length) return [];

    const corpus = [];
    for (const document of documents) {
      for (const chunk of splitPassages(document.text)) {
        const terms = tokenize(chunk.text);
        if (terms.length) corpus.push({ document, passage: chunk.text, page: chunk.page, terms });
      }
    }
    if (!corpus.length) return [];

    // BM25-style ranking: rare query terms count more than common terms,
    // while passage length normalization prevents long pages dominating.
    const docFrequency = new Map();
    for (const term of queryTerms) {
      docFrequency.set(term, corpus.reduce((count, item) => count + (item.terms.includes(term) ? 1 : 0), 0));
    }
    const averageLength = corpus.reduce((sum, item) => sum + item.terms.length, 0) / corpus.length;
    const total = corpus.length;
    const k1 = 1.35, b = 0.72;
    const hits = corpus.map(item => {
      const counts = new Map();
      for (const term of item.terms) counts.set(term, (counts.get(term) || 0) + 1);
      let score = 0;
      for (const term of queryTerms) {
        const tf = counts.get(term) || 0;
        if (!tf) continue;
        const df = docFrequency.get(term) || 0;
        const idf = Math.log(1 + (total - df + 0.5) / (df + 0.5));
        score += idf * (tf * (k1 + 1)) /
          (tf + k1 * (1 - b + b * item.terms.length / Math.max(1, averageLength)));
      }
      const normalizedQuestion = String(question || "").toLocaleLowerCase().trim();
      const normalizedPassage = item.passage.toLocaleLowerCase();
      if (normalizedQuestion.length > 5 && normalizedPassage.includes(normalizedQuestion)) score *= 1.8;
      const matched = queryTerms.filter(term => counts.has(term)).length;
      const coverage = matched / queryTerms.length;
      score *= 0.65 + coverage * 0.7;
      return { ...item, score, coverage };
    });
    return hits.filter(hit => hit.score > 0 && hit.coverage >= 0.25)
      .sort((a, b) => b.score - a.score);
  }

  async function searchKnowledge(query, limit = 4) {
    const documents = await getDocuments();
    const hits = findRelevant(query, documents);
    return hits.slice(0, Math.max(1, Math.min(6, limit))).map(hit => ({
      name: hit.document.name,
      passage: hit.passage.slice(0, 1400),
      score: Number(hit.score.toFixed(3)),
      coverage: Number(hit.coverage.toFixed(2)),
      page: hit.page
    }));
  }

  async function askKnowledge() {
    const question = String($("knowledgeQuestion")?.value || "").trim();
    if (!question) return;
    const button = $("knowledgeAskButton");
    if (button) button.disabled = true;
    const output = $("knowledgeAnswer");
    try {
      const documents = await getDocuments();
      const hits = findRelevant(question, documents);
      if (!hits.length) {
        output.textContent = documents.length
          ? "I couldn't find a matching passage in your saved documents. Try different keywords or add another document."
          : "Your library is empty. Add a document first, then ask a question about it.";
        return;
      }
      output.replaceChildren();
      const intro = document.createElement("p");
      intro.textContent = "Here are the closest passages I found. This is local document retrieval, not a generated or verified summary:";
      output.appendChild(intro);
      hits.forEach((hit, index) => {
        const card = document.createElement("article");
        card.className = "knowledge-result";
        const heading = document.createElement("strong");
        heading.textContent = "[" + (index + 1) + "] " + hit.document.name;
        const passage = document.createElement("p");
        passage.textContent = hit.passage;
        card.append(heading, passage);
        output.appendChild(card);
      });
      const note = document.createElement("small");
      note.className = "muted";
      note.textContent = "Check the original document before relying on important details.";
      output.appendChild(note);
    } catch (error) {
      setStatus(error.message || "Knowledge search failed.", true);
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function renderLibrary() {
    const list = $("knowledgeLibrary");
    if (!list) return;
    const documents = (await getDocuments()).sort((a, b) => b.addedAt - a.addedAt);
    $("knowledgeCount").textContent = documents.length + " document" + (documents.length === 1 ? "" : "s");
    list.replaceChildren();
    if (!documents.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No documents yet. Add a PDF or text file to build your knowledge library.";
      list.appendChild(empty);
      return;
    }
    documents.forEach(document => {
      const row = document.createElement("div");
      row.className = "knowledge-document";
      const details = document.createElement("div");
      details.className = "knowledge-document-main";
      const name = document.createElement("strong");
      name.textContent = document.name;
      const meta = document.createElement("small");
      meta.textContent = Math.max(1, Math.round(document.text.length / 1000)) + "K characters · Added " + new Date(document.addedAt).toLocaleDateString();
      details.append(name, meta);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "knowledge-remove";
      remove.textContent = "Remove";
      remove.addEventListener("click", async () => {
        if (!confirm("Remove " + document.name + " from this browser's knowledge library?")) return;
        await deleteDocument(document.id);
        await renderLibrary();
        setStatus("Document removed from this browser.");
      });
      row.append(details, remove);
      list.appendChild(row);
    });
  }

  function init() {
    if (!$("knowledgeSection")) return;
    $("knowledgeImportButton")?.addEventListener("click", () => $("knowledgeFiles")?.click());
    $("knowledgeFiles")?.addEventListener("change", event => importFiles(event.target.files));
    $("knowledgeAskButton")?.addEventListener("click", askKnowledge);
    $("knowledgeQuestion")?.addEventListener("keydown", event => {
      if (event.key === "Enter") askKnowledge();
    });
    renderLibrary().catch(error => setStatus(error.message, true));
  }

  window.JARVIS_KNOWLEDGE = Object.freeze({ search: searchKnowledge });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
