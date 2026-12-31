/* JARVIS AI 6.0 - Code, PDF, Charts and Agent Studio */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = value => String(value).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const style = document.createElement("style");
  style.textContent = `
    .studio-wrap{max-width:1100px;margin:24px auto;padding:0 18px}.studio-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0}
    .studio-tabs button,.studio-btn{border:1px solid var(--border,#ddd);border-radius:9px;padding:10px 14px;background:var(--card,#fff);color:inherit;cursor:pointer}
    .studio-tabs button.active,.studio-btn.primary{background:#245eea;color:white;border-color:#245eea}
    .studio-panel{display:none}.studio-panel.active{display:block}.studio-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
    .studio-field{width:100%;min-height:220px;padding:12px;border:1px solid #aaa;border-radius:9px;background:var(--card,#fff);color:inherit;font:13px/1.5 monospace;resize:vertical}
    .studio-preview{width:100%;height:330px;border:1px solid #aaa;border-radius:9px;background:white}.studio-output{white-space:pre-wrap;padding:12px;border:1px solid #aaa;border-radius:9px;min-height:90px}
    .studio-row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.studio-panel input,.studio-panel textarea{max-width:100%}
    @media(max-width:700px){.studio-grid{grid-template-columns:1fr}.studio-preview{height:260px}}
  `;
  document.head.appendChild(style);
  const nav = document.querySelector(".navigation");
  if (nav && !document.querySelector('[data-page="studio"]')) {
    const b=document.createElement("button"); b.className="nav-btn"; b.dataset.page="studio"; b.innerHTML='⌘ <span>AI Studio</span>';
    b.addEventListener("click",()=>showStudio()); nav.appendChild(b);
  }
  const main=document.querySelector(".main-area");
  if (!main || $("studioSection")) return;
  const section=document.createElement("section"); section.id="studioSection"; section.className="page";
  section.innerHTML=`
    <div class="section-heading"><p class="eyebrow">JARVIS AI 6.0</p><h1>AI Studio</h1><p>Code, documents, charts and task planning in one workspace.</p></div>
    <div class="studio-wrap">
      <div class="studio-tabs">
        <button class="active" data-tab="code">Code Studio</button><button data-tab="brain">AI Brain</button><button data-tab="pdf">PDF Studio</button><button data-tab="chart">Chart Studio</button><button data-tab="agent">AI Agent</button>
      </div>
      <div id="studio-code" class="studio-panel active">
        <div class="studio-row"><button class="studio-btn primary" id="runCode">Run preview</button><button class="studio-btn" id="saveCode">Save project</button><button class="studio-btn" id="downloadCode">Download HTML</button><button class="studio-btn" id="resetCode">Restore starter</button><button class="studio-btn" id="askCode">Ask JARVIS to improve</button></div><p id="codeSaveStatus" class="muted" role="status">Your code is saved only in this browser when you edit.</p>
        <div class="studio-grid"><textarea id="codeEditor" class="studio-field" spellcheck="false"><!doctype html>
<html><head><style>body{font-family:Arial;padding:24px}button{padding:10px}</style></head>
<body><h1>Hello from JARVIS Code Studio</h1><button onclick="document.querySelector('h1').textContent='It works!'">Test me</button></body></html></textarea><iframe id="codePreview" class="studio-preview" title="Code preview" sandbox="allow-scripts"></iframe></div>
        <p class="muted">Preview runs in a sandboxed frame. Do not run code you don't trust.</p><div id="codeAnswer" class="studio-output">AI coding help will appear here when the AI model is enabled.</div>
      </div>
      <div id="studio-brain" class="studio-panel">
        <h3>Ask the JARVIS AI model</h3><textarea id="brainPrompt" class="studio-field" placeholder="Ask a question, request reasoning, or ask for code..."></textarea><div class="studio-row"><button class="studio-btn primary" id="brainAsk">Ask JARVIS</button></div><div id="brainAnswer" class="studio-output">Enable the AI model in Settings to use open-ended AI answers.</div>
      </div>
      <div id="studio-pdf" class="studio-panel">
        <h3>Read a PDF</h3><input id="pdfFile" type="file" accept="application/pdf"><div class="studio-row"><button class="studio-btn primary" id="readPdf">Extract PDF text</button><button class="studio-btn" id="summarizePdf">Summarize with AI</button></div><h3>Create a PDF</h3><input id="pdfTitle" placeholder="Document title"><textarea id="pdfBody" class="studio-field" placeholder="Write the content to include in your PDF..."></textarea><div class="studio-row"><button class="studio-btn primary" id="makePdf">Create and download PDF</button></div><div id="pdfOutput" class="studio-output">PDF text and status will appear here.</div>
      </div>
      <div id="studio-chart" class="studio-panel">
        <h3>Chart Generator</h3><p>Enter labels and numeric values separated by commas.</p><input id="chartLabels" value="Jan,Feb,Mar,Apr" placeholder="Labels"><input id="chartValues" value="12,19,8,15" placeholder="Values"><select id="chartType"><option value="bar">Bar</option><option value="line">Line</option><option value="pie">Pie</option></select><div class="studio-row"><button class="studio-btn primary" id="makeChart">Generate chart</button><button class="studio-btn" id="downloadChart">Download PNG</button></div><canvas id="chartCanvas" style="max-height:380px"></canvas><div id="chartOutput" class="studio-output">Chart preview will appear here.</div>
      </div>
      <div id="studio-agent" class="studio-panel">
        <h3>AI Agent task planner</h3><p>Describe a task. JARVIS will break it into steps and identify what it can safely do.</p><textarea id="agentTask" class="studio-field" placeholder="Example: Plan and build a portfolio website..."></textarea><div class="studio-row"><button class="studio-btn primary" id="planAgent">Plan task</button></div><div id="agentOutput" class="studio-output">The agent will create a plan. Actions that change external systems require your approval.</div>
      </div>
    </div>`;
  main.appendChild(section);
  const tabs=section.querySelectorAll("[data-tab]");
  tabs.forEach(btn=>btn.addEventListener("click",()=>{tabs.forEach(x=>x.classList.toggle("active",x===btn));section.querySelectorAll(".studio-panel").forEach(p=>p.classList.toggle("active",p.id==="studio-"+btn.dataset.tab));}));
  function showStudio(tab){
    if(typeof window.showPage==="function") window.showPage("home");
    document.querySelectorAll(".page").forEach(p=>p.classList.remove("active-page"));
    section.classList.add("active-page");
    document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.page==="studio"));
    if($("pageTitle")) $("pageTitle").textContent="JARVIS AI Studio";
    if(tab){
      const target=section.querySelector('[data-tab="'+tab+'"]');
      if(target) target.click();
    }
  }
  window.showStudio=showStudio;
  const starterCode = $("codeEditor").value;
  const projectStorageKey = "jarvis_code_studio_project_v1";
  let saveTimer = null;
  function setCodeStatus(message) {
    const node = $("codeSaveStatus");
    if (node) node.textContent = message;
  }
  function saveProject(showMessage = true) {
    try {
      localStorage.setItem(projectStorageKey, $("codeEditor").value);
      if (showMessage) setCodeStatus("Project saved in this browser on this device.");
      return true;
    } catch (error) {
      setCodeStatus("Could not save locally. Browser storage may be full or disabled.");
      return false;
    }
  }
  try {
    const savedProject = localStorage.getItem(projectStorageKey);
    if (savedProject !== null) {
      $("codeEditor").value = savedProject;
      setCodeStatus("Restored your last saved Code Studio project.");
    }
  } catch (error) {
    setCodeStatus("Browser storage is unavailable. Use Download HTML to keep a copy.");
  }
  $("codeEditor").addEventListener("input", () => {
    setCodeStatus("Unsaved changes…");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveProject(false) && setCodeStatus("Auto-saved in this browser."), 700);
  });
  $("runCode").onclick=()=>{$("codePreview").srcdoc=$("codeEditor").value;};
  $("saveCode").onclick=()=>saveProject();
  $("resetCode").onclick=()=>{
    if (!window.confirm("Replace the current editor contents with the starter example? Download your work first if you want to keep it.")) return;
    $("codeEditor").value = starterCode;
    saveProject();
    $("codePreview").srcdoc = starterCode;
  };
  $("downloadCode").onclick=()=>download(new Blob([$("codeEditor").value],{type:"text/html;charset=utf-8"}),"jarvis-project.html");
  async function ask(prompt,target){const ai=window.JARVIS_AI;if(!ai?.reply){target.textContent="AI model is not ready. Enable it in Settings → Website AI model.";return;}target.textContent="Thinking...";try{const lang=$("language")?.value||"en";target.textContent=await ai.reply(prompt,lang,[]);}catch(e){target.textContent="AI error: "+e.message;}}
  $("askCode").onclick=()=>ask("Review and improve this code. Return the complete corrected code and explain important changes:\n"+$("codeEditor").value,$("codeAnswer"));
  $("brainAsk").onclick=()=>ask($("brainPrompt").value,$("brainAnswer"));
  let pdfText="";
  $("readPdf").onclick=async()=>{const file=$("pdfFile").files[0];if(!file){$("pdfOutput").textContent="Choose a PDF first.";return;}try{$("pdfOutput").textContent="Loading PDF reader...";const pdfjs=await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";const doc=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;let text="";for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i);const c=await page.getTextContent();text+="\n\n[Page "+i+"]\n"+c.items.map(x=>x.str).join(" ");}pdfText=text;$("pdfOutput").textContent=text.slice(0,18000)+(text.length>18000?"\n\n[Text preview truncated]":"");}catch(e){$("pdfOutput").textContent="Could not read PDF: "+e.message;}};
  $("summarizePdf").onclick=()=>pdfText?ask("Summarize this PDF. State key points and limitations:\n"+pdfText.slice(0,12000),$("pdfOutput")):$("pdfOutput").textContent="Extract a PDF first.";
  $("makePdf").onclick=async()=>{try{const {jsPDF}=await import("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.es.min.js");const doc=new jsPDF();doc.setFontSize(18);doc.text($("pdfTitle").value||"JARVIS Document",15,20);doc.setFontSize(11);const lines=doc.splitTextToSize($("pdfBody").value||" ",180);let y=32;for(const line of lines){if(y>280){doc.addPage();y=18;}doc.text(line,15,y);y+=6;}doc.save("jarvis-document.pdf");$("pdfOutput").textContent="PDF created and downloaded.";}catch(e){$("pdfOutput").textContent="PDF creation failed: "+e.message;}};
  let chart=null;
  window.renderWeatherChart = async function(weatherData){
    showStudio("chart");
    const {Chart}=await import("https://cdn.jsdelivr.net/npm/chart.js@4.4.7/auto/+esm");
    const daily=weatherData?.daily||{};
    const labels=(daily.time||[]).map(value=>new Date(value+"T12:00:00").toLocaleDateString([], {weekday:"short",day:"numeric"}));
    const highs=daily.temperature_2m_max||[];
    const lows=daily.temperature_2m_min||[];
    if(!labels.length||highs.length!==labels.length||lows.length!==labels.length) throw new Error("The weather provider did not return a complete forecast.");
    if(chart) chart.destroy();
    chart=new Chart($("chartCanvas"),{
      type:"line",
      data:{labels,datasets:[
        {label:"High temperature (°C)",data:highs,tension:0.3},
        {label:"Low temperature (°C)",data:lows,tension:0.3}
      ]},
      options:{responsive:true,maintainAspectRatio:true,plugins:{title:{display:true,text:"3-Day Weather Forecast — "+(weatherData.location?.name||"")},legend:{display:true}},scales:{y:{title:{display:true,text:"Temperature (°C)"}}}}
    });
    $("chartLabels").value=labels.join(",");
    $("chartValues").value=highs.join(",");
    $("chartType").value="line";
    $("chartOutput").textContent="3-day weather chart created for "+(weatherData.location?.name||"the selected city")+". Use Download PNG to save it.";
  };
  $("makeChart").onclick=async()=>{try{const {Chart}=await import("https://cdn.jsdelivr.net/npm/chart.js@4.4.7/auto/+esm");const labels=$("chartLabels").value.split(",").map(x=>x.trim());const values=$("chartValues").value.split(",").map(Number);if(labels.length!==values.length||values.some(x=>!Number.isFinite(x)))throw Error("Enter the same number of labels and valid numeric values.");if(chart)chart.destroy();chart=new Chart($("chartCanvas"),{type:$("chartType").value,data:{labels,datasets:[{label:"Values",data:values}]},options:{responsive:true,plugins:{legend:{display:true}}}});$("chartOutput").textContent="Chart generated.";}catch(e){$("chartOutput").textContent="Chart error: "+e.message;}};
  $("downloadChart").onclick=()=>{const canvas=$("chartCanvas");if(!canvas.width){$("chartOutput").textContent="Generate a chart first.";return;}const a=document.createElement("a");a.href=canvas.toDataURL("image/png");a.download="jarvis-chart.png";a.click();};
  $("planAgent").onclick=()=>ask("Create a practical numbered plan for this task. Separate steps JARVIS can perform from steps requiring user approval. Do not claim to execute anything:\n"+$("agentTask").value,$("agentOutput"));
  function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
})();