// JARVIS optional on-device language model.
// No hosted inference API and no API key. Model weights are downloaded from
// the public WebLLM model registry only after the user presses Enable Local AI.
"use strict";

let engine = null;
let loading = false;
let lastError = "";
let engineMode = "";

function setStatus(message) {
  const node = document.getElementById("localAIStatus");
  if (node) node.textContent = message;
}

function supported() {
  // WebAssembly is the CPU fallback; WebGPU is optional acceleration.
  return Boolean(window.isSecureContext && typeof WebAssembly === "object");
}

async function initialize() {
  if (engine) return true;
  if (loading) return false;

  if (!supported()) {
    lastError = "This browser does not provide secure WebAssembly support.";
    setStatus("On-device AI is unavailable in this browser. Built-in JARVIS commands remain available.");
    return false;
  }

  loading = true;
  const button = document.getElementById("enableLocalAIButton");
  if (button) {
    button.disabled = true;
    button.textContent = "Loading model...";
  }

  try {
    // Prefer WebGPU when an adapter is actually available.
    if (navigator.gpu) {
      try {
        setStatus("Checking graphics support...");
        const adapter = await navigator.gpu.requestAdapter();
        if (adapter) {
          setStatus("Loading the accelerated local AI engine...");
          const webllm = await import("https://esm.run/@mlc-ai/web-llm");
          const availableModels = webllm.prebuiltAppConfig?.model_list || [];
          const supportsF16 = adapter.features?.has("shader-f16");
          const preferredModels = supportsF16
            ? ["SmolLM2-360M-Instruct-q4f16_1-MLC", "SmolLM2-360M-Instruct-q4f32_1-MLC"]
            : ["SmolLM2-360M-Instruct-q4f32_1-MLC", "SmolLM2-135M-Instruct-q0f32-MLC"];
          const modelId = preferredModels.find(id =>
            availableModels.some(model => model.model_id === id)
          );

          if (modelId) {
            engine = await webllm.CreateMLCEngine(modelId, {
              initProgressCallback: progress => {
                setStatus("Local AI: " + (progress?.text || "Preparing model..."));
              }
            });
            engineMode = "webgpu";
            setStatus("Local AI is ready (GPU mode). No AI API key is being used.");
            if (button) button.textContent = "Local AI Ready";
            return true;
          }
        }
      } catch (gpuError) {
        console.warn("JARVIS WebGPU startup failed; switching to CPU/WASM:", gpuError);
      }
    }

    // CPU fallback: Transformers.js runs an ONNX model through WebAssembly.
    setStatus("No compatible GPU found. Starting CPU mode; the first model download may take a few minutes...");
    const transformers = await import("https://esm.sh/@huggingface/transformers@3.7.2");
    transformers.env.allowLocalModels = false;
    transformers.env.useBrowserCache = true;
    if (transformers.env.backends?.onnx?.wasm) {
      transformers.env.backends.onnx.wasm.numThreads = 1;
      transformers.env.backends.onnx.wasm.proxy = false;
    }

    const generator = await transformers.pipeline(
      "text2text-generation",
      "Xenova/LaMini-Flan-T5-77M",
      {
        device: "wasm",
        progress_callback: progress => {
          if (progress?.status === "progress" && progress?.file) {
            const percent = Number.isFinite(progress.progress) ? Math.round(progress.progress) : 0;
            setStatus("Downloading CPU model: " + progress.file + " " + percent + "%");
          } else if (progress?.status) {
            setStatus("CPU model: " + progress.status);
          }
        }
      }
    );

    engine = {
      chat: {
        completions: {
          create: async ({ messages, max_tokens }) => {
            const prompt = messages.map(message =>
              (message.role === "system" ? "Instructions: " : message.role === "user" ? "User: " : "JARVIS: ") +
              String(message.content || "")
            ).join("\\n") + "\\nJARVIS:";
            const output = await generator(prompt, {
              max_new_tokens: Math.min(Number(max_tokens) || 160, 220),
              do_sample: false
            });
            const generated = output?.[0]?.generated_text || "";
            return { choices: [{ message: { content: generated.trim() } }] };
          }
        }
      }
    };
    engineMode = "wasm";
    setStatus("Local AI is ready (CPU/WASM mode). No AI API key is being used.");
    if (button) button.textContent = "Local AI Ready (CPU)";
    return true;
  } catch (error) {
    lastError = error?.message || String(error);
    console.error("JARVIS local AI initialization failed:", error);
    setStatus("Local AI could not start: " + lastError + " Built-in JARVIS commands still work.");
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
    ...(Array.isArray(history) ? history.slice(-6) : []),
    { role: "user", content: String(prompt || "").slice(0, 1800) }
  ];

  const result = await engine.chat.completions.create({
    messages,
    temperature: 0.4,
    max_tokens: 220
  });

  return result?.choices?.[0]?.message?.content?.trim() || "";
}

window.JARVIS_AI = {
  supported,
  initialize,
  isReady: () => Boolean(engine),
  getMode: () => engineMode,
  reply,
  getError: () => lastError
};

document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("enableLocalAIButton");
  if (!button) return;

  if (!supported()) {
    setStatus("WebAssembly is unavailable. Built-in JARVIS commands will continue working.");
    button.disabled = true;
    button.textContent = "Not supported on this device";
    return;
  }

  setStatus(navigator.gpu
    ? "GPU acceleration will be tried first; CPU/WASM mode is the automatic fallback."
    : "No WebGPU detected. CPU/WASM mode is available; enable Local AI to download the model.");
  button.addEventListener("click", () => initialize());
});
