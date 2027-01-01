"""Optional JARVIS speech-recognition service.

The service transcribes microphone audio with local Whisper. JARVIS's existing
browser-local model remains responsible for responses, tools and memory.
"""
import os
from contextlib import asynccontextmanager

from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineWorker
from pipecat.processors.audio.vad_processor import VADProcessor
from pipecat.services.whisper.stt import WhisperSTTService
from pipecat.transports.base_transport import TransportParams
from pipecat.transports.smallwebrtc.connection import SmallWebRTCConnection
from pipecat.transports.smallwebrtc.request_handler import (
    SmallWebRTCPatchRequest,
    SmallWebRTCRequest,
    SmallWebRTCRequestHandler,
)
from pipecat.transports.smallwebrtc.transport import SmallWebRTCTransport
from pipecat.turns.user_start import VADUserTurnStartStrategy
from pipecat.turns.user_stop import SpeechTimeoutUserTurnStopStrategy
from pipecat.turns.user_turn_processor import UserTurnProcessor
from pipecat.turns.user_turn_strategies import UserTurnStrategies
from pipecat.workers.runner import WorkerRunner

ALLOWED_ORIGINS = [
    item.strip()
    for item in os.getenv("JARVIS_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if item.strip()
]
MODEL = os.getenv("JARVIS_WHISPER_MODEL", "tiny")
handler = SmallWebRTCRequestHandler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await handler.close()


app = FastAPI(title="JARVIS Voice Service", version="1.0.0", lifespan=lifespan)

app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Content-Type"],
    )


def verify_origin(request: Request):
    origin = request.headers.get("origin", "")
    if origin not in ALLOWED_ORIGINS:
        raise HTTPException(status_code=403, detail="Origin is not allowed.")


@app.get("/health")
async def health():
    return {
        "success": True,
        "service": "JARVIS Voice",
        "transport": "small-webrtc",
        "speechRecognition": "local-whisper",
        "model": MODEL,
        "ready": True,
    }


async def run_voice_session(connection: SmallWebRTCConnection):
    transport = SmallWebRTCTransport(
        webrtc_connection=connection,
        params=TransportParams(
            audio_in_enabled=True,
            audio_out_enabled=False,
        ),
    )

    vad = VADProcessor(vad_analyzer=SileroVADAnalyzer())
    stt = WhisperSTTService(
        model=MODEL,
        language=None,
        device="cpu",
    )
    turns = UserTurnProcessor(
        user_turn_strategies=UserTurnStrategies(
            start=[VADUserTurnStartStrategy(enable_interruptions=False)],
            stop=[SpeechTimeoutUserTurnStopStrategy(user_speech_timeout=0.8)],
        )
    )

    pipeline = Pipeline([
        transport.input(),
        vad,
        stt,
        turns,
        transport.output(),
    ])
    worker = PipelineWorker(pipeline, enable_rtvi=True)
    runner = WorkerRunner(handle_sigint=False)

    @transport.event_handler("on_client_disconnected")
    async def on_client_disconnected(_transport, _connection):
        await worker.cancel()

    await runner.add_workers(worker)
    await runner.run()


@app.post("/api/offer")
async def offer(
    request: SmallWebRTCRequest,
    background_tasks: BackgroundTasks,
    http_request: Request,
):
    verify_origin(http_request)

    async def start_session(connection: SmallWebRTCConnection):
        background_tasks.add_task(run_voice_session, connection)

    return await handler.handle_web_request(
        request=request,
        webrtc_connection_callback=start_session,
    )


@app.patch("/api/offer")
async def add_ice_candidate(
    request: SmallWebRTCPatchRequest,
    http_request: Request,
):
    verify_origin(http_request)
    await handler.handle_patch_request(request)
    return {"success": True}


@app.exception_handler(Exception)
async def handle_unexpected_error(_request, exc):
    # Avoid returning internal exception details to the public client.
    print(f"JARVIS voice service error: {type(exc).__name__}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": "Voice service error."},
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "server:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "7860")),
    )
