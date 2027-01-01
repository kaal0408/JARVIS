"use strict";

const $ = id => document.getElementById(id);
const SETTINGS_KEY = "jarvis7_settings";
const PIXI_URL = "https://cdn.jsdelivr.net/npm/pixi.js@6.5.10/dist/browser/pixi.min.js";
const LIVE2D_URL = "https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/index.min.js";

let app = null;
let model = null;
let resizeObserver = null;
let loading = false;

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function saveSettings() {
  const settings = {
    ...readSettings(),
    live2dModelUrl: $("live2dModelUrl")?.value.trim() || "",
    live2dCoreUrl: $("live2dCoreUrl")?.value.trim() || ""
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

function setStatus(message, isError = false) {
  const node = $("live2dStatus");
  if (!node) return;
  node.textContent = message;
  node.dataset.state = isError ? "error" : "info";
}

function loadScript(src, id) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id);
    if (existing?.dataset.loaded === "true") return resolve();
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("Could not load Live2D runtime: " + src));
    };
    document.head.appendChild(script);
  });
}

function validHttpsUrl(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(label + " must be a valid URL.");
  }
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error(label + " must use HTTPS.");
  }
  return url.href;
}

function destroyViewer() {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (model && app) {
    app.stage.removeChild(model);
    model.destroy({ children: true });
    model = null;
  }
  if (app) {
    app.destroy(true, { children: true, texture: false, baseTexture: false });
    app = null;
  }
}

function fitModel() {
  if (!app || !model) return;
  const width = app.renderer.width;
  const height = app.renderer.height;
  const bounds = model.getLocalBounds();
  const scale = Math.min((width * 0.92) / Math.max(bounds.width, 1), (height * 0.94) / Math.max(bounds.height, 1));
  model.anchor?.set(0.5, 1);
  model.scale.set(scale);
  model.position.set(width / 2, height * 0.98);
}

async function loadAvatar() {
  if (loading) return;
  const settings = saveSettings();
  if (!settings.live2dModelUrl || !settings.live2dCoreUrl) {
    setStatus("Add both a Live2D model3.json URL and your licensed Cubism Core JavaScript URL in Settings.", true);
    return;
  }

  loading = true;
  setStatus("Loading Live2D runtime and character...");
  try {
    const modelUrl = validHttpsUrl(settings.live2dModelUrl, "Model URL");
    const coreUrl = validHttpsUrl(settings.live2dCoreUrl, "Cubism Core URL");
    await loadScript(coreUrl, "jarvis-live2d-cubism-core");
    await loadScript(PIXI_URL, "jarvis-pixi-runtime");
    if (!window.PIXI) throw new Error("PixiJS did not initialize.");
    await loadScript(LIVE2D_URL, "jarvis-live2d-display");
    const Live2DModel = window.PIXI?.live2d?.Live2DModel;
    if (!Live2DModel) throw new Error("Live2D display plugin did not initialize.");

    destroyViewer();
    const canvas = $("live2dCanvas");
    const host = $("live2dStage");
    app = new window.PIXI.Application({
      view: canvas,
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 1.5)
    });
    model = await Live2DModel.from(modelUrl);
    app.stage.addChild(model);
    fitModel();
    model.on("hit", hitAreas => {
      if (hitAreas?.includes("body")) model.motion("tap_body");
    });
    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(fitModel);
      resizeObserver.observe(host);
    } else {
      window.addEventListener("resize", fitModel);
    }
    $("live2dPlaceholder")?.classList.add("hidden");
    setStatus("JARVIS avatar is online. Tap the character to interact.");
  } catch (error) {
    console.error("JARVIS Live2D error:", error);
    destroyViewer();
    // Always restore the bundled anime fallback when an optional model fails.
    $("live2dPlaceholder")?.classList.remove("hidden");
    setStatus("Built-in JARVIS anime avatar is still active. " + (error.message || "The optional Live2D model could not be loaded."), true);
  } finally {
    loading = false;
  }
}

function applyAvatarMode(enabled) {
  // Keep the bundled character visible unless a custom model has loaded successfully.
  if (!model) $("live2dPlaceholder")?.classList.remove("hidden");
  const panel = document.querySelector(".live2d-panel");
  if (panel) panel.hidden = !enabled;
  if (!enabled) {
    destroyViewer();
    setStatus("Avatar Mode is off.");
  } else {
    const settings = readSettings();
    setStatus(settings.live2dModelUrl && settings.live2dCoreUrl
      ? "Built-in anime assistant is online. Add a custom Live2D model below to replace it."
      : "Built-in anime assistant is online. Custom Live2D model is optional.");
  }
}

function init() {
  const settings = readSettings();
  // Defensive reset: the built-in anime character is the permanent default.
  $("live2dPlaceholder")?.classList.remove("hidden");
  if ($("live2dModelUrl")) $("live2dModelUrl").value = settings.live2dModelUrl || "";
  if ($("live2dCoreUrl")) $("live2dCoreUrl").value = settings.live2dCoreUrl || "";

  // Default to ON for new installs and for older installs that never made
  // an explicit choice. Preserve an intentional OFF choice across deploys.
  const enabled = settings.live2dModePreferenceSet
    ? settings.live2dEnabled !== false
    : true;
  const modeToggle = $("live2dModeToggle");
  if (modeToggle) {
    modeToggle.checked = enabled;
    const updated = {
      ...settings,
      live2dEnabled: enabled,
      live2dModePreferenceSet: Boolean(settings.live2dModePreferenceSet)
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    applyAvatarMode(enabled);

    modeToggle.addEventListener("change", () => {
      const next = {
        ...readSettings(),
        live2dEnabled: modeToggle.checked,
        live2dModePreferenceSet: true
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      applyAvatarMode(modeToggle.checked);
    });
  }

  $("loadLive2dButton")?.addEventListener("click", loadAvatar);
  $("unloadLive2dButton")?.addEventListener("click", () => {
    destroyViewer();
    $("live2dPlaceholder")?.classList.remove("hidden");
    setStatus("Custom Live2D model unloaded. Built-in anime assistant remains available.");
  });
  $("saveLive2dSettingsButton")?.addEventListener("click", () => {
    saveSettings();
    setStatus("Live2D settings saved on this device.");
  });
  window.addEventListener("beforeunload", destroyViewer);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
