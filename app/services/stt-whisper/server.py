import asyncio
import json
import logging
import os
import signal
from typing import Optional

import numpy as np
import websockets
from vosk import KaldiRecognizer, Model

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("stt")

MODEL_PATH = os.getenv("VOSK_MODEL_PATH", "/models/vosk-model-small-en-us-0.15")
SAMPLE_RATE = int(os.getenv("SAMPLE_RATE", "16000"))
HOST = os.getenv("STT_HOST", "0.0.0.0")
PORT = int(os.getenv("STT_PORT", "9000"))


class Session:
  def __init__(self, recognizer: KaldiRecognizer, websocket: websockets.WebSocketServerProtocol):
    self.recognizer = recognizer
    self.websocket = websocket

  async def handle_audio(self, data: bytes):
    if not data:
      return
    # Vosk expects 16-bit PCM
    audio = np.frombuffer(data, dtype=np.int16)
    audio_bytes = audio.tobytes()
    if self.recognizer.AcceptWaveform(audio_bytes):
      result = json.loads(self.recognizer.Result())
      text = result.get("text", "").strip()
      if text:
        await self.websocket.send(json.dumps({"type": "partial", "text": text, "final": True}))
    else:
      partial = json.loads(self.recognizer.PartialResult())
      text = partial.get("partial", "").strip()
      if text:
        await self.websocket.send(json.dumps({"type": "partial", "text": text, "final": False}))


async def stream_handler(websocket: websockets.WebSocketServerProtocol):
  session_id = websocket.path.split("sessionId=")[-1] if "sessionId" in websocket.path else "unknown"
  logger.info("Client connected: %s", session_id)
  recognizer = KaldiRecognizer(MODEL, SAMPLE_RATE)
  recognizer.SetWords(True)
  session = Session(recognizer, websocket)

  try:
    async for message in websocket:
      if isinstance(message, str):
        payload = json.loads(message)
        if payload.get("type") == "flush":
          result = json.loads(recognizer.FinalResult())
          text = result.get("text", "").strip()
          if text:
            await websocket.send(json.dumps({"type": "partial", "text": text, "final": True}))
        continue
      await session.handle_audio(message)
  except websockets.ConnectionClosedOK:
    logger.info("Connection closed: %s", session_id)
  except Exception:
    logger.exception("Error in session %s", session_id)


async def health_handler(websocket: websockets.WebSocketServerProtocol):
  await websocket.send(json.dumps({"status": "ok"}))


async def main():
  async with websockets.serve(stream_handler, HOST, PORT, process_request=process_request):
    logger.info("STT server running on ws://%s:%s/stream", HOST, PORT)
    await asyncio.Future()  # run forever


async def process_request(path, request_headers):
  if path == "/health":
    return http_response(200, json.dumps({"status": "ok"}), "application/json")
  if path.startswith("/stream"):
    return None  # handled by websocket
  return http_response(404, json.dumps({"error": "not_found"}), "application/json")


def http_response(status: int, body: str, content_type: str):
  headers = [
    ("Content-Type", content_type),
    ("Content-Length", str(len(body)))
  ]
  return status, headers, body.encode("utf-8")


def load_model(path: str) -> Model:
  if not os.path.exists(path):
    raise RuntimeError(f"Vosk model not found at {path}. Download and mount the model directory.")
  return Model(path)


MODEL: Optional[Model] = None


def init_model():
  global MODEL
  MODEL = load_model(MODEL_PATH)


def shutdown_handler(signum, frame):
  logger.info("Received signal %s, shutting down.", signum)
  raise SystemExit


if __name__ == "__main__":
  signal.signal(signal.SIGTERM, shutdown_handler)
  signal.signal(signal.SIGINT, shutdown_handler)
  init_model()
  asyncio.run(main())
