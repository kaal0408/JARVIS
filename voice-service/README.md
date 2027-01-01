# JARVIS Voice Service

Optional real-time speech recognition service powered by Pipecat and local Whisper.

## Architecture

- The JARVIS website remains the source of truth for chat, local AI, dialogue handling, memory and tools.
- This service only captures microphone audio over WebRTC and transcribes it locally with Whisper.
- Final transcripts are sent to the browser through Pipecat's RTVI client protocol. The browser submits them to the existing JARVIS `sendCommand()` flow.
- Spoken replies continue to use the browser's built-in speech synthesis. No hosted LLM or paid speech API is required.
- If this service is unavailable, JARVIS keeps its existing browser speech-recognition fallback.

## Run locally

Python 3.11+ is required.

```bash
cd voice-service
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python server.py
```

The first connection downloads the selected Whisper model. Set `JARVIS_WHISPER_MODEL` to `tiny` (default), `base`, or `small` to trade accuracy for memory and speed. The model runs on CPU and automatically detects English/Hindi speech.

The service listens on `0.0.0.0:$PORT` (default 7860). Health check: `/health`.

## Deploy as a separate Render Web Service

Create a new **Web Service** from this same GitHub repository:

- Root Directory: `voice-service`
- Runtime: Python
- Build Command: `pip install -r requirements.txt`
- Start Command: `python server.py`
- Health Check Path: `/health`
- Environment:
  - `JARVIS_WHISPER_MODEL=tiny`
  - `JARVIS_ALLOWED_ORIGINS=https://your-existing-jarvis-site.onrender.com`

Do not replace or modify the existing Node service. Add the new service URL to the JARVIS website's optional voice-service setting after it is deployed.

### Hosting note

Local Whisper inference is CPU- and memory-intensive. Render's smallest instances may be slow or run out of memory; test with `tiny` first, then try `base`. For reliable WebRTC across restrictive mobile networks, a TURN relay may be needed. SmallWebRTC uses peer-to-peer media and does not require a paid media provider.

## Privacy

Audio is processed by this service and is not intentionally saved to disk. Transcripts are passed to the open JARVIS page for processing. The signaling endpoints reject browser requests unless their Origin exactly matches `JARVIS_ALLOWED_ORIGINS`. Set this variable to your deployed JARVIS website URL before enabling the service. This origin check is a browser security boundary, not account authentication; do not share the service URL as a private API credential.
