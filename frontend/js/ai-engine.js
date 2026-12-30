// JARVIS optional on-device language model.
// No hosted inference API and no API key. Model weights are downloaded from
// the public WebLLM model registry only after the user presses Enable Local AI.
"use strict";

let engine = null;
let loading = false;
let lastError = "";

function setStatus(message) {
  const node = document.getElementById("localAIStatus");
  if (node) node.textContent = message;
}

function supported() {
  return Boolean(navigator.gpu && window.isSecureContext);
}

async function initialize() {
  if (engine) return true;
  if (loading) return false;

  if (!supported()) {
    lastError = "WebGPU is not available in this browser/device.";
    setStatus("Local AI is not supported on this device. Built-in JARVIS commands remain available.");
    return false;
  }

  loading = true;
  const button = document.getElementById("enableLocalAIButton");
  if (button) {
    button.disabled = true;
    button.textContent = "Loading model...";
  }
  setStatus("Checking graphics support...");

  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error("No compatible graphics adapter was found.");

    setStatus("Loading the local AI engine. The first download may be large...");
    const webllm = await import("https://esm.run/@mlc-ai/web-llm");
    const availableModels = webllm.prebuiltAppConfig?.model_list || [];
    const supportsF16 = adapter.features?.has("shader-f16");
    const preferredModels = supportsF16
      ? ["SmolLM2-360M-Instruct-q4f16_1-MLC", "SmolLM2-360M-Instruct-q4f32_1-MLC"]
      : ["SmolLM2-360M-Instruct-q4f32_1-MLC", "SmolLM2-135M-Instruct-q0f32-MLC"];
    const modelId = preferredModels.find(id =>
      availableModels.some(model => model.model_id === id)
    );
    if (!modelId) throw new Error("No compatible small model is available in this WebLLM version.");

    setStatus("Preparing " + modelId + "...");
    engine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: progress => {
        const text = progress?.text || "Preparing local model...";
        setStatus("Local AI: " + text);
      }
    });

    setStatus("Local AI is ready on this device. No AI API key is being used.");
    if (button) button.textContent = "Local AI Ready";
    return true;
  } catch (error) {
    lastError = error?.message || String(error);
    console.error("JARVIS local AI initialization failed:", error);
    setStatus("Local AI could not start: " + lastError + " Built-in commands still work.");
    if (button) button.textContent = "Try Local AI Again";
    return false;
  } finally {
    loading = false;
    if (button && !engine) button.disabled = false;
  }
}

async function reply(prompt, language, history) {
  if (!engine) return "";
  const lang = language === "hi" ? "Hindi" : "English";
  const messages = [
    {
      role: "system",
      content: "You are JARVIS, a helpful personal assistant. Reply in " + lang +
        ". Be accurate, clear and concise. Do not claim to have performed actions or accessed live information unless a JARVIS tool supplied it. Never output HTML or executable code unless explicitly requested. If unsure, say so."
    },
    ...(Array.isArray(history) ? history.slice(-8) : []),
    { role: "user", content: String(prompt || "").slice(0, 3000) }
  ];

  const result = await engine.chat.completions.create({
    messages,
    temperature: 0.65,
    max_tokens: 450
  });

  return result?.choices?.[0]?.message?.content?.trim() || "";
}

window.JARVIS_AI = {
  supported,
  initialize,
  isReady: () => Boolean(engine),
  reply,
  getError: () => lastError
};

document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("enableLocalAIButton");
  if (!button) return;

  if (!supported()) {
    setStatus("This browser/device does not currently expose WebGPU. Built-in JARVIS features will continue working.");
    button.disabled = true;
    button.textContent = "Not supported on this device";
    return;
  }

  setStatus("Compatible graphics support detected. Enable Local AI when you are ready to download the model.");
  button.addEventListener("click", () => initialize());
});
