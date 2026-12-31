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
    .studio-row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
    .studio-workspace{display:grid;grid-template-columns:180px minmax(0,1fr);gap:12px;margin:12px 0}
    .studio-file-sidebar{border:1px solid #aaa;border-radius:9px;padding:12px;min-width:0}
    .studio-file-list{display:grid;gap:6px;margin:10px 0}
    .studio-file-actions{gap:5px}.studio-file-actions .studio-btn{padding:7px 9px;font-size:12px}
    .studio-file-btn{width:100%;text-align:left;padding:9px;border:1px solid var(--border,#ddd);border-radius:7px;background:var(--card,#fff);color:inherit;cursor:pointer;overflow-wrap:anywhere}
    .studio-file-btn.active{border-color:#245eea;background:rgba(36,94,234,.1)}
    .studio-file-heading{display:flex;justify-content:space-between;gap:8px;margin:0 0 7px}
    .studio-editor-area{min-width:0}.studio-editor-area .studio-field{min-height:300px;height:100%;box-sizing:border-box}
    .studio-completion{display:none;position:absolute;z-index:5;left:12px;bottom:12px;max-width:min(360px,calc(100% - 24px));max-height:190px;overflow:auto;background:#172033;color:#e5edf9;border:1px solid #64748b;border-radius:8px;box-shadow:0 8px 24px #0005;padding:5px}.studio-completion.open{display:block}.studio-completion button{display:block;width:100%;text-align:left;border:0;border-radius:5px;background:transparent;color:inherit;padding:7px 9px;font:12px ui-monospace,monospace;cursor:pointer}.studio-completion button[aria-selected="true"],.studio-completion button:hover{background:#29466d}\n    .studio-highlight-wrap{position:relative;min-height:300px;border:1px solid #64748b;border-radius:9px;overflow:hidden;background:#101827;margin-bottom:8px}
    .studio-highlight-wrap pre,.studio-highlight-wrap textarea{box-sizing:border-box;margin:0;width:100%;min-height:300px;height:100%;padding:12px;border:0;border-radius:0;font:13px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;tab-size:2;white-space:pre;overflow:auto;letter-spacing:normal}
    .studio-highlight-wrap pre{position:absolute;inset:0;pointer-events:none;color:#dbeafe;background:#101827}
    .studio-highlight-wrap pre code{font:inherit;color:inherit;background:transparent;text-shadow:none}
    .studio-highlight-wrap textarea{position:relative;display:block;resize:vertical;background:transparent;color:transparent;-webkit-text-fill-color:transparent;caret-color:#fff;outline-offset:2px;z-index:1}
    .studio-highlight-wrap textarea::selection{background:rgba(59,130,246,.38);-webkit-text-fill-color:transparent}
    .studio-highlight-wrap .hljs-comment,.studio-highlight-wrap .hljs-quote{color:#94a3b8}
    .studio-highlight-wrap .hljs-string,.studio-highlight-wrap .hljs-attr{color:#86efac}
    .studio-highlight-wrap .hljs-keyword,.studio-highlight-wrap .hljs-selector-tag{color:#c4b5fd}
    .studio-highlight-wrap .hljs-number,.studio-highlight-wrap .hljs-literal{color:#fbbf24}
    .studio-highlight-wrap .hljs-title,.studio-highlight-wrap .hljs-function{color:#7dd3fc}
    .studio-highlight-wrap .hljs-tag,.studio-highlight-wrap .hljs-name{color:#f9a8d4}
    @media(max-width:700px){.studio-highlight-wrap,.studio-highlight-wrap pre,.studio-highlight-wrap textarea{min-height:260px}}
    @media(max-width:700px){.studio-workspace{grid-template-columns:1fr}.studio-file-list{display:flex;overflow-x:auto}.studio-file-btn{width:auto;min-width:110px}.studio-editor-area .studio-field{min-height:260px}}.studio-panel input,.studio-panel textarea{max-width:100%}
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
        <div class="studio-row"><button class="studio-btn primary" id="runCode">Run preview</button><button class="studio-btn" id="saveCode">Save project</button><button class="studio-btn" id="downloadCode">Download current file</button><button class="studio-btn" id="downloadProject">Download all files</button><button class="studio-btn" id="downloadProjectZip">Export ZIP</button><button class="studio-btn" id="resetCode">Restore starter</button><button class="studio-btn primary" id="askCode">Ask JARVIS to improve project</button></div>
        <textarea id="projectTask" class="studio-field" style="min-height:76px" placeholder="Describe what you want JARVIS to build, fix or improve across the whole project..."></textarea>
        <p id="codeSaveStatus" class="muted" role="status">Project files are saved locally in this browser.</p>
        <div class="studio-workspace">
          <aside class="studio-file-sidebar"><strong>PROJECT FILES</strong><div class="studio-row studio-file-actions"><button class="studio-btn" id="addProjectFile" type="button">+ Add</button><button class="studio-btn" id="renameProjectFile" type="button">Rename</button><button class="studio-btn" id="deleteProjectFile" type="button">Delete</button></div><div id="codeFileList" class="studio-file-list"></div><p class="muted">HTML, CSS and JavaScript run in the preview. Python is editable and downloadable.</p></aside>
          <div class="studio-editor-area"><div class="studio-file-heading"><strong id="activeFileName">index.html</strong><span id="activeFileType">HTML</span></div><div class="studio-row studio-editor-tools"><button class="studio-btn" id="editorFind" type="button">Find</button><button class="studio-btn" id="editorReplace" type="button">Replace</button><button class="studio-btn" id="editorIndent" type="button">Indent</button><button class="studio-btn" id="editorOutdent" type="button">Outdent</button><select id="editorSnippet" class="studio-btn" aria-label="Code snippet"><option value="">Insert snippet…</option><option value="console">Console log</option><option value="function">Function</option><option value="event">Click event listener</option><option value="html">HTML starter</option><option value="media">CSS media query</option><option value="python">Python function</option></select><button class="studio-btn" id="insertSnippet" type="button">Insert</button><button class="studio-btn primary" id="aiComplete" type="button">AI Complete</button><span class="muted" id="editorPosition" aria-live="polite">Ln 1, Col 1</span></div><div class="studio-highlight-wrap" id="editorWrap"><pre id="editorHighlight" aria-hidden="true"><code id="editorHighlightCode"></code></pre><div id="editorCompletion" class="studio-completion" role="listbox" aria-label="Code completion"></div><textarea id="codeEditor" class="studio-field" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Project file editor"></textarea></div><p class="muted">Shortcuts: Tab indent · Shift+Tab outdent · Ctrl/Cmd+F find · Ctrl/Cmd+H replace · Ctrl/Cmd+S save · Ctrl/Cmd+Shift+Space AI completion.</p><div id="aiCompletionReview" class="studio-output" hidden><strong>AI suggestion preview</strong><pre id="aiCompletionText" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><div class="studio-row"><button class="studio-btn primary" id="acceptAICompletion" type="button">Insert suggestion</button><button class="studio-btn" id="discardAICompletion" type="button">Discard</button></div></div></div>
        </div>
        <iframe id="codePreview" class="studio-preview" title="Code preview" sandbox="allow-scripts"></iframe>
        <p class="muted">Preview runs in a sandboxed frame. Do not run code you don't trust.</p>
        <div class="studio-row"><button class="studio-btn" id="checkProject">Check project</button><button class="studio-btn primary" id="testWebsite">Test website</button><button class="studio-btn" id="analyzeTestResults">AI analyze test</button><button class="studio-btn primary" id="autoFixProject">AI Auto-Fix</button><button class="studio-btn" id="debugProject">Debug project</button><button class="studio-btn" id="clearConsole">Clear diagnostics</button></div>
        <h3>Project diagnostics</h3><pre id="projectConsole" class="studio-output" role="log" aria-live="polite">Diagnostics will appear here. Run Check project or Preview.</pre>
        <div id="codeAnswer" class="studio-output">AI coding help will appear here when the AI model is enabled.</div>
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
  const starterFiles = {
    "index.html": "<!doctype html>\\n<html lang=\"en\">\\n<head>\\n  <meta charset=\"UTF-8\">\\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\\n  <title>My JARVIS Project</title>\\n  <link rel=\"stylesheet\" href=\"style.css\">\\n</head>\\n<body>\\n  <main class=\"app\">\\n    <h1>Hello from JARVIS Code Studio</h1>\\n    <p>Edit the HTML, CSS and JavaScript files to build your project.</p>\\n    <button id=\"demoButton\">Test JavaScript</button>\\n    <p id=\"demoResult\"></p>\\n  </main>\\n  <script src=\"script.js\"><\\/script>\\n</body>\\n</html>",
    "style.css": "body { font-family: Arial, sans-serif; margin: 0; padding: 32px; background: #f4f6fb; color: #172033; }\\n.app { max-width: 680px; margin: auto; padding: 28px; background: white; border-radius: 16px; }\\nbutton { padding: 10px 16px; border: 0; border-radius: 8px; background: #245eea; color: white; cursor: pointer; }",
    "script.js": "document.getElementById('demoButton')?.addEventListener('click', () => {\\n  document.getElementById('demoResult').textContent = 'JavaScript is working!';\\n});",
    "main.py": "# JARVIS Code Studio Python file\\n# Edit and download this file. Python execution is not enabled in this browser preview.\\n\\ndef main():\\n    print('Hello from JARVIS')\\n\\nif __name__ == '__main__':\\n    main()"
  };
  const projectStorageKey = "jarvis_code_studio_workspace_v2";
  let projectFiles = {...starterFiles};
  let activeFile = "index.html";
  let saveTimer = null;
  function setCodeStatus(message) { const node=$("codeSaveStatus"); if(node) node.textContent=message; }
  function renderFileList() {
    const list=$("codeFileList"); list.replaceChildren();
    Object.keys(projectFiles).forEach(name=>{
      const button=document.createElement("button");
      button.type="button"; button.className="studio-file-btn"+(name===activeFile?" active":"");
      button.textContent=name; button.setAttribute("aria-pressed",String(name===activeFile));
      button.addEventListener("click",()=>switchFile(name)); list.appendChild(button);
    });
    $("activeFileName").textContent=activeFile;
    $("activeFileType").textContent=(activeFile.split(".").pop()||"FILE").toUpperCase();
  }
  const validProjectFilename = name => /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(name) && name !== "." && name !== "..";
  function addProjectFile() {
    const name=window.prompt("New file name (example: about.html, app.js, notes.txt):","");
    if(name===null)return;
    const clean=name.trim();
    if(!validProjectFilename(clean)){window.alert("Use 1–64 letters, numbers, dots, underscores or hyphens. The name must start with a letter or number.");return;}
    if(Object.prototype.hasOwnProperty.call(projectFiles,clean)){window.alert("A file with that name already exists.");return;}
    projectFiles[clean]="";activeFile=clean;$("codeEditor").value="";
    renderFileList();saveProject();$("codeEditor").focus();setCodeStatus("Created "+clean+".");
  }
  function renameProjectFile() {
    const name=window.prompt("Rename current file:",activeFile);
    if(name===null)return;
    const clean=name.trim();
    if(!validProjectFilename(clean)){window.alert("That filename is not valid.");return;}
    if(clean===activeFile)return;
    if(Object.prototype.hasOwnProperty.call(projectFiles,clean)){window.alert("A file with that name already exists.");return;}
    projectFiles[activeFile]=$("codeEditor").value;
    projectFiles[clean]=projectFiles[activeFile];delete projectFiles[activeFile];
    activeFile=clean;renderFileList();saveProject();setCodeStatus("Renamed file to "+clean+".");
  }
  function deleteProjectFile() {
    if(Object.keys(projectFiles).length<2){window.alert("A project must contain at least one file.");return;}
    if(!window.confirm("Delete "+activeFile+"? This cannot be undone."))return;
    delete projectFiles[activeFile];
    activeFile=Object.keys(projectFiles)[0];$("codeEditor").value=projectFiles[activeFile];
    renderFileList();saveProject();$("codePreview").srcdoc="";setCodeStatus("Deleted the selected file.");
  }
  $("addProjectFile").onclick=addProjectFile;
  $("renameProjectFile").onclick=renameProjectFile;
  $("deleteProjectFile").onclick=deleteProjectFile;
  function switchFile(name) {
    if(!(name in projectFiles)) return;
    projectFiles[activeFile]=$("codeEditor").value;
    activeFile=name; $("codeEditor").value=projectFiles[name]; renderFileList(); refreshHighlight();
  }
  function saveProject(showMessage=true) {
    projectFiles[activeFile]=$("codeEditor").value;
    try { localStorage.setItem(projectStorageKey,JSON.stringify(projectFiles)); if(showMessage)setCodeStatus("All project files saved in this browser on this device."); return true; }
    catch(error){setCodeStatus("Could not save locally. Browser storage may be full or disabled.");return false;}
  }
  try {
    const saved=localStorage.getItem(projectStorageKey);
    if(saved){const parsed=JSON.parse(saved);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed)){const valid={};Object.entries(parsed).forEach(([name,value])=>{if(typeof name==="string"&&typeof value==="string"&&/^[a-zA-Z0-9._-]{1,64}$/.test(name))valid[name]=value;});if(Object.keys(valid).length)projectFiles=valid;}}
    else {const legacy=localStorage.getItem("jarvis_code_studio_project_v1");if(legacy!==null)projectFiles["index.html"]=legacy;}
  } catch(error){setCodeStatus("Saved project could not be read. You can restore the starter files.");}
  if(!(activeFile in projectFiles)) activeFile=Object.keys(projectFiles)[0]||"index.html";
  $("codeEditor").value=projectFiles[activeFile]; renderFileList(); refreshHighlight();
  $("codeEditor").addEventListener("input",()=>{
    projectFiles[activeFile]=$("codeEditor").value;setCodeStatus("Unsaved changes…");clearTimeout(saveTimer);
    saveTimer=setTimeout(()=>saveProject(false)&&setCodeStatus("Project auto-saved in this browser."),700);
  });
  const editor=$("codeEditor");
  const highlightCode=$("editorHighlightCode"),highlightPre=$("editorHighlight");
  let highlightReady=false;
  function editorLanguage(){
    const ext=(activeFile.split(".").pop()||"").toLowerCase();
    return ({html:"xml",htm:"xml",js:"javascript",mjs:"javascript",cjs:"javascript",css:"css",json:"json",py:"python",ts:"typescript",md:"markdown",sh:"bash",yml:"yaml",yaml:"yaml"}[ext]||"plaintext");
  }
  function refreshHighlight(){
    if(!highlightCode)return;
    const value=editor.value||" ";
    highlightCode.textContent=value.endsWith("\\n")?value+" ":value;
    highlightCode.className="language-"+editorLanguage();
    if(window.hljs&&highlightReady){try{window.hljs.highlightElement(highlightCode);}catch(error){highlightCode.textContent=value;}}
    highlightPre.scrollTop=editor.scrollTop;highlightPre.scrollLeft=editor.scrollLeft;
  }
  function loadSyntaxHighlighter(){
    const css=document.createElement("link");css.rel="stylesheet";css.href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.10.0/styles/github-dark.min.css";document.head.appendChild(css);
    const script=document.createElement("script");script.src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.10.0/highlight.min.js";script.async=true;
    script.onload=()=>{highlightReady=true;refreshHighlight();};script.onerror=()=>{highlightCode.textContent=editor.value;};document.head.appendChild(script);
  }
  loadSyntaxHighlighter();
  editor.addEventListener("input",refreshHighlight);
  editor.addEventListener("scroll",()=>{highlightPre.scrollTop=editor.scrollTop;highlightPre.scrollLeft=editor.scrollLeft;});

  const completionBox=$("editorCompletion");
  let completionItems=[],completionIndex=0;
  const completionSets={javascript:["const","let","function","return","if","else","for","while","async","await","try","catch","console.log","document.querySelector","addEventListener","fetch","JSON.stringify"],typescript:["interface","type","const","let","function","return","async","await","Promise","string","number","boolean"],xml:["html","head","body","div","main","section","button","input","form","script","style","meta","title","a","img"],css:["display","flex","grid","position","margin","padding","color","background","border","width","height","font-size","@media","justify-content","align-items"],python:["def","class","return","if","elif","else","for","while","import","from","as","try","except","with","print","range"],json:["true","false","null"]};
  function hideCompletions(){completionBox.classList.remove("open");completionBox.replaceChildren();completionItems=[];}
  function showCompletions(){
    const match=editor.value.slice(0,editor.selectionStart).match(/[A-Za-z_$][\\w$.-]*$/);
    if(!match||match[0].length<2){hideCompletions();return;}
    const prefix=match[0].toLowerCase(),words=[...(completionSets[editorLanguage()]||[]),...(completionSets.javascript||[])];
    completionItems=[...new Set(words)].filter(word=>word.toLowerCase().startsWith(prefix)&&word.toLowerCase()!==prefix).slice(0,7);
    if(!completionItems.length){hideCompletions();return;}
    completionIndex=0;completionBox.replaceChildren();
    completionItems.forEach((word,index)=>{const button=document.createElement("button");button.type="button";button.setAttribute("role","option");button.setAttribute("aria-selected",String(index===0));button.textContent=word;button.addEventListener("mousedown",event=>event.preventDefault());button.addEventListener("click",()=>applyCompletion(word));completionBox.appendChild(button);});
    completionBox.classList.add("open");
  }
  function applyCompletion(word){
    const match=editor.value.slice(0,editor.selectionStart).match(/[A-Za-z_$][\\w$.-]*$/);if(!match)return;
    const start=editor.selectionStart-match[0].length;editor.setRangeText(word,start,editor.selectionEnd,"end");editor.dispatchEvent(new Event("input",{bubbles:true}));hideCompletions();editor.focus();refreshHighlight();updateEditorPosition();
  }
  const snippets={console:"console.log('JARVIS debug:', value);",function:"function myFunction() {\\n  // Your code here\\n  return true;\\n}",event:"document.querySelector('#myButton')?.addEventListener('click', () => {\\n  // Handle click\\n});",html:"<!doctype html>\\n<html lang=\"en\">\\n<head>\\n  <meta charset=\"UTF-8\">\\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\\n  <title>My page</title>\\n</head>\\n<body>\\n  <main></main>\\n</body>\\n</html>",media:"@media (max-width: 700px) {\\n  /* Responsive styles */\\n}",python:"def my_function(value):\\n    # Your code here\\n    return value"};
  $("insertSnippet").addEventListener("click",()=>{const key=$("editorSnippet").value;if(!key||!snippets[key])return;replaceSelection(snippets[key]);$("editorSnippet").value="";refreshHighlight();editor.focus();});
  let pendingAICompletion=null;
  function clearAICompletion(){
    pendingAICompletion=null;
    $("aiCompletionReview").hidden=true;
    $("aiCompletionText").textContent="";
  }
  async function requestAICompletion(){
    const ai=window.JARVIS_AI;
    if(!ai?.reply){setCodeStatus("Local AI engine is not available yet.");return;}
    if(!ai.isReady?.()){setCodeStatus("Local AI is still loading. Wait until Settings shows Local AI Ready, then try again.");return;}
    projectFiles[activeFile]=editor.value;
    const source=editor.value, caret=editor.selectionStart, file=activeFile;
    const before=source.slice(Math.max(0,caret-650),caret);
    const after=source.slice(caret,Math.min(source.length,caret+320));
    const language=editorLanguage();
    const fileNames=Object.keys(projectFiles).filter(name=>name!==file);
    const referenced=fileNames.filter(name=>{
      const base=name.replace(/\\.[^.]+$/,"");
      return source.includes(name)||source.includes(base);
    });
    const ranked=fileNames.sort((a,b)=>{
      const score=name=>(referenced.includes(name)?10:0)+
        (name.split(".").pop()===file.split(".").pop()?2:0)+
        (/(config|route|api|util|style|script|index|app)/i.test(name)?1:0);
      return score(b)-score(a);
    });
    const related=ranked.slice(0,2).map(name=>{
      const content=projectFiles[name]||"";
      return name+": "+content.slice(0,260)+(content.length>260?" …":"");
    }).join("\\n");
    const prompt=[
      "You are JARVIS, a project-aware inline code completion engine.",
      "Return only code to insert at the cursor. No fences, explanations, labels, or repeated context.",
      "Complete a small, correct continuation. Respect existing code and related-file APIs, names, styles and conventions. Do not duplicate code already after the cursor.",
      "Current file: "+file+" ("+language+"). Workspace files: "+Object.keys(projectFiles).join(", "),
      "RELATED PROJECT CONTEXT (may be empty):",
      related||"(no other file context)",
      "BEFORE CURSOR:",
      before||"(start)",
      "<<<CURSOR>>>",
      "AFTER CURSOR:",
      after||"(end)"
    ].join("\\n\\n");
    const button=$("aiComplete");
    button.disabled=true;button.textContent="Generating…";
    setCodeStatus("Local AI is checking the current file and related workspace files…");
    clearAICompletion();
    try{
      const raw=await ai.reply(prompt,$("language")?.value||"en",[]);
      let suggestion=String(raw||"").trim();
      if(suggestion.startsWith("\x60\x60\x60"))suggestion=suggestion.replace(/^.{3}[^\n]*\n?/,"").replace(/\n?^.{3}$/m,"");
      if(!suggestion)throw new Error("The local model returned an empty completion.");
      if(suggestion.length>12000)throw new Error("Completion was too long. Try placing the cursor closer to the code you want completed.");
      pendingAICompletion={file,source,caret,suggestion};
      $("aiCompletionText").textContent=suggestion;
      $("aiCompletionReview").hidden=false;
      setCodeStatus("Review the suggestion. It will not change your file until you insert it.");
    }catch(error){
      setCodeStatus("AI completion failed: "+(error?.message||String(error)));
    }finally{
      button.disabled=false;button.textContent="AI Complete";
    }
  }
  $("aiComplete").addEventListener("click",requestAICompletion);
  $("acceptAICompletion").addEventListener("click",()=>{
    if(!pendingAICompletion)return;
    if(activeFile!==pendingAICompletion.file||editor.value!==pendingAICompletion.source){
      setCodeStatus("The file changed while the suggestion was being generated. Generate a fresh completion to avoid inserting it at the wrong location.");
      clearAICompletion();return;
    }
    editor.focus();
    editor.setSelectionRange(pendingAICompletion.caret,pendingAICompletion.caret);
    replaceSelection(pendingAICompletion.suggestion);
    refreshHighlight();hideCompletions();clearAICompletion();
    setCodeStatus("AI completion inserted. Review and test the code before using it.");
  });
  $("discardAICompletion").addEventListener("click",clearAICompletion);

  editor.addEventListener("input",showCompletions);
  function updateEditorPosition(){
    const before=editor.value.slice(0,editor.selectionStart), lines=before.split("\\n");
    $("editorPosition").textContent="Ln "+lines.length+", Col "+(lines[lines.length-1].length+1);
  }
  function replaceSelection(text){const start=editor.selectionStart,end=editor.selectionEnd;editor.setRangeText(text,start,end,"end");editor.dispatchEvent(new Event("input",{bubbles:true}));updateEditorPosition();}
  function indentSelection(outdent=false){
    const start=editor.selectionStart,end=editor.selectionEnd,value=editor.value;
    const lineStart=value.lastIndexOf("\\n",Math.max(0,start-1))+1;
    const selected=value.slice(lineStart,end), rows=selected.split("\\n");
    const updated=rows.map(line=>outdent?line.replace(/^ {1,2}|^\\t/,""): "  "+line).join("\\n");
    editor.setRangeText(updated,lineStart,end,"select");
    editor.dispatchEvent(new Event("input",{bubbles:true}));updateEditorPosition();
  }
  function findInEditor(replace=false){
    const needle=window.prompt(replace?"Find text to replace:":"Find text:");
    if(needle===null||!needle)return;
    if(replace){
      const replacement=window.prompt("Replace with:","");
      if(replacement===null)return;
      const count=editor.value.split(needle).length-1;
      if(!count){window.alert("No matches found.");return;}
      if(!window.confirm("Replace "+count+" occurrence(s)?"))return;
      editor.value=editor.value.split(needle).join(replacement);
      editor.dispatchEvent(new Event("input",{bubbles:true}));
      window.alert("Replaced "+count+" occurrence(s).");
    }else{
      const from=editor.selectionEnd;
      let at=editor.value.indexOf(needle,from);
      if(at<0)at=editor.value.indexOf(needle);
      if(at<0){window.alert("No matches found.");return;}
      editor.focus();editor.setSelectionRange(at,at+needle.length);updateEditorPosition();
    }
  }
  $("editorFind").onclick=()=>findInEditor(false);
  $("editorReplace").onclick=()=>findInEditor(true);
  $("editorIndent").onclick=()=>indentSelection(false);
  $("editorOutdent").onclick=()=>indentSelection(true);
  editor.addEventListener("click",updateEditorPosition);
  editor.addEventListener("keyup",updateEditorPosition);
  editor.addEventListener("keydown",event=>{
    if((event.ctrlKey||event.metaKey)&&event.shiftKey&&event.code==="Space"){event.preventDefault();requestAICompletion();return;}
    if(completionBox.classList.contains("open")&&(event.key==="ArrowDown"||event.key==="ArrowUp")){event.preventDefault();completionIndex=(completionIndex+(event.key==="ArrowDown"?1:completionItems.length-1))%completionItems.length;[...completionBox.children].forEach((node,index)=>node.setAttribute("aria-selected",String(index===completionIndex)));return;}
    if(completionBox.classList.contains("open")&&event.key==="Enter"){event.preventDefault();applyCompletion(completionItems[completionIndex]);return;}
    if(event.key==="Escape"){hideCompletions();return;}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){event.preventDefault();saveProject();return;}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="f"){event.preventDefault();findInEditor(false);return;}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="h"){event.preventDefault();findInEditor(true);return;}
    if(event.key==="Tab"){event.preventDefault();indentSelection(event.shiftKey);return;}
    if(event.key==="Enter"){
      const start=editor.selectionStart,lineStart=editor.value.lastIndexOf("\\n",start-1)+1;
      const indent=(editor.value.slice(lineStart,start).match(/^\\s*/)||[""])[0];
      event.preventDefault();replaceSelection("\\n"+indent);
    }
  });
  function logDiagnostic(message) {
    const panel=$("projectConsole");
    if(!panel)return;
    panel.textContent=(panel.textContent==="Diagnostics will appear here. Run Check project or Preview."?"":panel.textContent+"\n")+String(message).slice(0,1200);
  }
  function checkProject() {
    projectFiles[activeFile]=$("codeEditor").value;
    const results=[];
    const html=projectFiles["index.html"]||"", js=projectFiles["script.js"]||"", css=projectFiles["style.css"]||"";
    if(!html.trim())results.push("WARNING: index.html is empty or missing.");
    else {
      if(!/<html[\s>]/i.test(html))results.push("WARNING: index.html has no html element.");
      if(!/<body[\s>]/i.test(html))results.push("WARNING: index.html has no body element.");
    }
    if(js.trim()){try{new Function(js);results.push("PASS: script.js syntax is valid.");}catch(error){results.push("ERROR: script.js syntax — "+error.message);}}
    else results.push("INFO: script.js is empty or missing.");
    if(css.trim()){const opens=(css.match(/{/g)||[]).length,closes=(css.match(/}/g)||[]).length;results.push(opens===closes?"PASS: style.css brace counts match.":"WARNING: style.css has mismatched braces.");}
    else results.push("INFO: style.css is empty or missing.");
    results.push("INFO: Python files are not executed by the browser checker.");
    $("projectConsole").textContent=results.join("\n");
    setCodeStatus(results.some(x=>x.startsWith("ERROR:"))?"Project check found errors.":"Project check complete.");
    return results;
  }
  $("checkProject").onclick=checkProject;
  $("testWebsite").onclick=()=>{
    checkProject();
    const frame=$("codePreview");
    if(!frame.srcdoc){$("projectConsole").textContent+="\nWARNING: Run Preview before testing.";return;}
    const token="jarvis-smoke-"+Date.now();
    $("projectConsole").textContent+="\n\nWEBSITE SMOKE TEST\nWaiting for preview inspection…";
    const receive=event=>{
      if(event.source!==frame.contentWindow||event.data?.jarvisSmokeTest!==token)return;
      window.removeEventListener("message",receive);
      $("projectConsole").textContent+="\n"+event.data.results.join("\n");
    };
    window.addEventListener("message",receive);
    frame.contentWindow.postMessage({jarvisRunSmokeTest:token},"*");
    setTimeout(()=>{window.removeEventListener("message",receive);if($("projectConsole").textContent.includes("Waiting for preview inspection…"))$("projectConsole").textContent+="\nERROR: Preview did not respond.";},2500);
  };
  function buildProjectDebugTask(){
    const previousDiagnostics=$("projectConsole").textContent||"";
    const results=checkProject();
    const runtime=previousDiagnostics==="Diagnostics cleared."?"":previousDiagnostics;
    const files=Object.keys(projectFiles);
    const source=projectFiles[activeFile]||"";
    const related=files.filter(name=>name!==activeFile&&(
      source.includes(name)||source.includes(name.replace(/\\.[^.]+$/,""))
    )).slice(0,5);
    return [
      "Perform a careful project-wide debugging review. Trace likely causes across file boundaries, check imports and referenced asset names, mismatched selectors, missing functions, inconsistent IDs, and runtime errors.",
      "Preserve existing behavior and design. Return only complete replacement contents for files that truly need changes, in the required JSON format.",
      "Active file: "+activeFile,
      "Related files referenced by the active file: "+(related.join(", ")||"No direct filename references detected."),
      "Static diagnostics:\n"+results.join("\n"),
      "Captured preview/runtime diagnostics (may include older messages):\n"+runtime.slice(-2200),
      "Do not execute or apply changes. JARVIS will show proposed file replacements for user approval."
    ].join("\n\n");
  }
  $("autoFixProject").onclick=()=>{
    $("projectTask").value="Review the complete multi-file project and fix the issues reported by the static diagnostics. Also check closely related bugs. Preserve existing design and behavior. Return complete updated contents only for files that need changes. Diagnostics:\n"+checkProject().join("\n");
    $("codeAnswer").textContent="Static diagnostics collected. JARVIS will propose fixes for your approval.";
    $("askCode").click();
  };
  $("debugProject").onclick=()=>{
    $("projectTask").value=buildProjectDebugTask();
    $("codeAnswer").textContent="Collecting static and preview diagnostics, then checking cross-file references. Proposed changes will require your approval.";
    $("askCode").click();
  };
  $("clearConsole").onclick=()=>$("projectConsole").textContent="Diagnostics cleared.";
  $("analyzeTestResults").onclick=()=>{if(!$("projectConsole").textContent.trim()||$("projectConsole").textContent==="Diagnostics cleared."){$("codeAnswer").textContent="Run Test website first to collect diagnostics.";return;} $("debugProject").click();};
  window.addEventListener("message",event=>{
    const frame=$("codePreview");
    if(!frame||event.source!==frame.contentWindow||!event.data||event.data.jarvisStudioLog!==true)return;
    logDiagnostic(event.data.level+": "+event.data.message);
  });
  function buildPreview() {
    projectFiles[activeFile]=$("codeEditor").value;
    const html=projectFiles["index.html"]||"<!doctype html><html><body><h1>Create index.html to preview</h1></body></html>";
    const css=projectFiles["style.css"]||"", js=projectFiles["script.js"]||"";
    const styleTag="<style>\n"+css.replace(/<\/style/gi,"<\\/style")+"\n</style>";
    const safeJs=js.replace(/<\/script/gi,"<\\/script");
    const monitor=`<script>(function(){
      var errors=[],warnings=[],clickListeners=new WeakSet(),originalAdd=EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener=function(type,listener,options){if(type==="click")clickListeners.add(this);return originalAdd.call(this,type,listener,options)};
      var originalError=console.error,originalWarn=console.warn;
      console.error=function(){errors.push(Array.from(arguments).join(" ").slice(0,350));return originalError.apply(this,arguments)};
      console.warn=function(){warnings.push(Array.from(arguments).join(" ").slice(0,350));return originalWarn.apply(this,arguments)};
      window.addEventListener("error",function(e){errors.push("Runtime error: "+(e.message||"Unknown error")+" ("+(e.filename||"inline")+":"+e.lineno+")")});
      window.addEventListener("unhandledrejection",function(e){errors.push("Unhandled promise rejection: "+String(e.reason&&e.reason.message||e.reason||"Unknown rejection"))});
      window.addEventListener("message",function(e){
        var token=e.data&&e.data.jarvisRunSmokeTest;if(!token)return;
        var out=[],controls=Array.from(document.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"],input[type="reset"]'));
        var forms=Array.from(document.forms),links=Array.from(document.querySelectorAll("a[href]")),images=Array.from(document.images);
        out.push("INFO: "+controls.length+" controls, "+forms.length+" forms, "+links.length+" links, "+images.length+" images found.");
        var unnamed=controls.filter(function(b){return !(b.innerText||b.value||b.getAttribute("aria-label")||b.title||"").trim()});
        out.push(unnamed.length?"WARNING: "+unnamed.length+" controls have no accessible name.":"PASS: All controls have accessible names.");
        var noListener=controls.filter(function(b){return !clickListeners.has(b)&&!b.onclick&&!b.hasAttribute("data-jarvis-test-safe")});
        out.push(noListener.length?"INFO: "+noListener.length+" controls have no directly detectable click handler; delegated handlers may still exist.":"PASS: Controls have detectable or opted-in click behavior.");
        var ids=Array.from(document.querySelectorAll("[id]")).map(function(n){return n.id}),dup=ids.filter(function(id,i){return ids.indexOf(id)!==i});
        out.push(dup.length?"WARNING: Duplicate IDs: "+Array.from(new Set(dup)).join(", "):"PASS: No duplicate IDs.");
        var missingAlt=images.filter(function(img){return !img.hasAttribute("alt")});
        out.push(missingAlt.length?"WARNING: "+missingAlt.length+" images are missing alt attributes.":"PASS: All images have alt attributes.");
        var broken=images.filter(function(img){return img.complete&&img.naturalWidth===0});
        out.push(broken.length?"ERROR: "+broken.length+" image(s) failed to load: "+broken.map(function(img){return img.currentSrc||img.src}).join(", "):"PASS: No currently broken images detected.");
        var fields=Array.from(document.querySelectorAll("input:not([type=hidden]),select,textarea"));
        var unlabeled=fields.filter(function(el){return !(el.getAttribute("aria-label")||el.getAttribute("aria-labelledby")||(el.labels&&el.labels.length))});
        out.push(unlabeled.length?"WARNING: "+unlabeled.length+" form fields have no associated label.":"PASS: Form fields have accessible labels.");
        var invalid=fields.filter(function(el){return el.willValidate&&!el.checkValidity()});
        out.push(invalid.length?"WARNING: "+invalid.length+" form fields currently fail native validation (often expected for empty required fields).":"PASS: No current native form validation errors.");
        var badLinks=links.filter(function(a){return !a.textContent.trim()&&!a.getAttribute("aria-label")&&!a.querySelector("img[alt]")});
        out.push(badLinks.length?"WARNING: "+badLinks.length+" links have no accessible name.":"PASS: Links have accessible names.");
        var fragments=links.map(function(a){var h=a.getAttribute("href")||"";return h.charAt(0)==="#"&&h.length>1?h.slice(1):null}).filter(Boolean);
        var missing=Array.from(new Set(fragments.filter(function(id){try{return !document.getElementById(decodeURIComponent(id))}catch(_){return true}})));
        out.push(missing.length?"ERROR: Broken in-page link targets: "+missing.join(", "):"PASS: In-page link targets exist.");
        var empty=links.filter(function(a){var h=(a.getAttribute("href")||"").trim();return !h||h==="#"});
        out.push(empty.length?"WARNING: "+empty.length+" links have empty or placeholder destinations.":"PASS: No empty or placeholder link destinations.");
        var safe=controls.filter(function(el){return el.getAttribute("data-jarvis-test-safe")==="true"}),tested=0;
        safe.forEach(function(el){try{el.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window}));tested++}catch(err){errors.push("Could not dispatch opted-in click test: "+(el.id||el.tagName)+": "+err.message)}});
        out.push(safe.length?"INFO: Dispatched non-native click events to "+tested+" explicitly opted-in safe controls.":"INFO: No controls opted in for click testing.");
        out.push("INFO: Form submissions and navigation were not triggered. Opted-in click handlers may still run.");
        out.push("INFO: External links and server/API responses are not network-tested.");
        setTimeout(function(){errors.forEach(function(x){out.push("ERROR: "+x)});warnings.forEach(function(x){out.push("WARNING: "+x)});if(!errors.length)out.push("PASS: No console/runtime errors observed during this audit window.");parent.postMessage({jarvisSmokeTest:token,results:out},"*")},120);
      });
    })();<\/script>`;
    const scriptTag=monitor+"<script>\n"+safeJs+"\n<\/script>";
    let output=html;
    if(/<\/head\s*>/i.test(output))output=output.replace(/<\/head\s*>/i,styleTag+"\n</head>");
    else output=styleTag+output;
    if(/<\/body\s*>/i.test(output))output=output.replace(/<\/body\s*>/i,scriptTag+"\n</body>");
    else output+=scriptTag;
    $("projectConsole").textContent="Preview started. Runtime errors and console warnings will appear here.";
    $("codePreview").srcdoc=output;setCodeStatus("Preview updated. Runtime diagnostics are active.");
  }
  $("runCode").onclick=buildPreview;
  $("saveCode").onclick=()=>saveProject();
  $("resetCode").onclick=()=>{
    if(!window.confirm("Replace all project files with the starter examples? Download your work first if you want to keep it."))return;
    projectFiles={...starterFiles};activeFile="index.html";$("codeEditor").value=projectFiles[activeFile];renderFileList();saveProject();$("codePreview").srcdoc="";
  };
  function downloadText(name,content,mime="text/plain;charset=utf-8"){download(new Blob([content],{type:mime}),name);}
  $("downloadCode").onclick=()=>downloadText(activeFile,$("codeEditor").value,activeFile.endsWith(".html")?"text/html;charset=utf-8":activeFile.endsWith(".css")?"text/css;charset=utf-8":activeFile.endsWith(".js")?"text/javascript;charset=utf-8":"text/plain;charset=utf-8");
  $("downloadProject").onclick=()=>{projectFiles[activeFile]=$("codeEditor").value;Object.entries(projectFiles).forEach(([name,content])=>downloadText(name,content));setCodeStatus("Downloaded "+Object.keys(projectFiles).length+" project files. Your browser may ask permission for multiple downloads.");};
  $("downloadProjectZip").onclick=async()=>{
    projectFiles[activeFile]=$("codeEditor").value;
    const button=$("downloadProjectZip");button.disabled=true;button.textContent="Preparing ZIP...";
    try{
      const {default:JSZip}=await import("https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm");
      const zip=new JSZip();
      Object.entries(projectFiles).forEach(([name,content])=>zip.file(name,content));
      const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6}});
      download(blob,"jarvis-project.zip");
      setCodeStatus("ZIP exported with "+Object.keys(projectFiles).length+" project files.");
    }catch(error){setCodeStatus("ZIP export failed: "+error.message);}
    finally{button.disabled=false;button.textContent="Export ZIP";}
  };
  async function ask(prompt,target){const ai=window.JARVIS_AI;if(!ai?.reply){target.textContent="AI model is not ready. Enable it in Settings → Website AI model.";return;}target.textContent="Thinking...";try{const lang=$("language")?.value||"en";target.textContent=await ai.reply(prompt,lang,[]);}catch(e){target.textContent="AI error: "+e.message;}}
  $("askCode").onclick=async()=>{
    projectFiles[activeFile]=$("codeEditor").value;
    const task=$("projectTask").value.trim();
    if(!task){$("codeAnswer").textContent="Describe the change you want across the project first.";return;}
    const ai=window.JARVIS_AI;
    if(!ai?.reply){$("codeAnswer").textContent="AI model is not ready. Enable it in Settings → Website AI model.";return;}
    const names=Object.keys(projectFiles);
    if(names.length>12){$("codeAnswer").textContent="This project has more than 12 files. Temporarily remove or split files so the local model can review the project safely.";return;}
    const snapshot=Object.fromEntries(names.map(name=>[name,projectFiles[name]]));
    const prompt=[
      "You are the coding assistant inside JARVIS Code Studio.",
      "Apply the user's requested change to the COMPLETE MULTI-FILE PROJECT, considering dependencies between files.",
      "Return ONLY valid JSON, with this exact shape:",
      '{"summary":"short explanation","files":{"filename.ext":"complete updated file contents"}}',
      "Include only files that need changes. Each files value must contain the complete replacement contents, not a patch or placeholder.",
      "Do not use markdown fences. Do not invent files unless necessary. Never include explanations outside JSON.",
      "USER REQUEST:",task,
      "CURRENT PROJECT FILES:",JSON.stringify(snapshot)
    ].join("\n\n");
    $("codeAnswer").textContent="JARVIS is reviewing "+names.length+" project files…";
    $("askCode").disabled=true;
    try{
      const language=$("language")?.value||"en";
      const raw=await ai.reply(prompt,language,[],{maxInputChars:10000});
      const cleaned=String(raw).trim().replace(/^\`\`\`(?:json)?\s*/i,"").replace(/\s*\`\`\`$/,"");
      const result=JSON.parse(cleaned);
      if(!result||typeof result!=="object"||!result.files||typeof result.files!=="object"||Array.isArray(result.files))throw new Error("The model did not return the required project JSON. Try a smaller request.");
      const changes=Object.entries(result.files);
      if(!changes.length)throw new Error("The model returned no file changes.");
      if(changes.length>12)throw new Error("The model returned too many file changes.");
      for(const [name,content] of changes){
        if(!validProjectFilename(name)||typeof content!=="string"||content.length>250000)throw new Error("Invalid or oversized file returned: "+name);
      }
      const unknown=changes.filter(([name])=>!Object.prototype.hasOwnProperty.call(snapshot,name));
      if(unknown.length)throw new Error("JARVIS proposed new files ("+unknown.map(x=>x[0]).join(", ")+"). Add them manually first, then retry.");
      const description=typeof result.summary==="string"?result.summary:"Project changes are ready.";
      const preview=changes.map(([name,content])=>"• "+name+" ("+content.length+" characters)").join("\n");
      if(!window.confirm(description+"\n\nFiles to replace:\n"+preview+"\n\nApply these changes? Your current files will be replaced.")){$("codeAnswer").textContent="Changes were not applied.";return;}
      changes.forEach(([name,content])=>{projectFiles[name]=content;});
      $("codeEditor").value=projectFiles[activeFile]||"";
      renderFileList();refreshHighlight();saveProject();
      $("codeAnswer").textContent=description+"\n\nUpdated files:\n"+preview+"\n\nReview the changes and press Run preview to test.";
    }catch(error){
      $("codeAnswer").textContent="Project update failed: "+error.message+"\nYour existing project files were not changed.";
    }finally{$("askCode").disabled=false;}
  };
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