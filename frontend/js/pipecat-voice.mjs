import { PipecatClient } from "https://esm.sh/@pipecat-ai/client-js@1.16.0";
import { SmallWebRTCTransport } from "https://esm.sh/@pipecat-ai/small-webrtc-transport@1.11.2";

let client = null;
let starting = false;

function normalizeEndpoint(value) {
  const url = new URL(String(value || "").trim());
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("The JARVIS voice service must use HTTPS.");
  }
  return url.origin;
}

async function start(baseUrl, onTranscript, onStatus) {
  if (starting || client) return;
  starting = true;
  onStatus?.("Connecting to JARVIS voice service...");

  try {
    const base = normalizeEndpoint(baseUrl);
    const health = await fetch(base + "/health", { cache: "no-store" });
    if (!health.ok) throw new Error("Voice service health check failed.");
    const status = await health.json();
    if (!status.success || status.service !== "JARVIS Voice") {
      throw new Error("This URL is not a JARVIS voice service.");
    }

    const transport = new SmallWebRTCTransport();
    client = new PipecatClient({
      transport,
      enableMic: true,
      enableCam: false,
      callbacks: {
        onConnected: () => onStatus?.("JARVIS voice is listening..."),
        onDisconnected: () => onStatus?.("JARVIS voice disconnected."),
        onUserTranscript: data => {
          if (data?.final && typeof data.text === "string" && data.text.trim()) {
            const transcript = data.text.trim();
            stop();
            onTranscript?.(transcript);
          }
        },
        onError: message => {
          console.warn("JARVIS Pipecat voice error:", message);
          onStatus?.("Voice connection error.");
        }
      }
    });

    await client.connect({
      webrtcRequestParams: { endpoint: base + "/api/offer" }
    });
  } catch (error) {
    await stop();
    throw error;
  } finally {
    starting = false;
  }
}

async function stop() {
  const active = client;
  client = null;
  if (active) {
    try {
      await active.disconnect();
    } catch (error) {
      console.warn("JARVIS voice disconnect:", error);
    }
  }
}

window.JARVIS_PIPECAT = { start, stop, isActive: () => Boolean(client || starting) };
