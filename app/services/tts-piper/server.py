import asyncio
import json
import logging
import os
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("piper")

VOICE_DIR = Path(os.getenv("PIPER_VOICE_DIR", "/voices"))
DEFAULT_VOICE = os.getenv("PIPER_DEFAULT_VOICE", "en_US-amy-medium")
HOST = os.getenv("TTS_HOST", "0.0.0.0")
PORT = int(os.getenv("TTS_PORT", "9010"))

app = FastAPI(title="Piper TTS Service")


class SynthesisRequest(BaseModel):
  text: str
  voice: str | None = None
  format: str = "pcm16"


def resolve_voice(voice_name: str) -> tuple[Path, Path]:
  model_path = VOICE_DIR / f"{voice_name}.onnx"
  config_path = VOICE_DIR / f"{voice_name}.onnx.json"
  if not model_path.exists() or not config_path.exists():
    raise FileNotFoundError(f"Voice {voice_name} not found in {VOICE_DIR}")
  return model_path, config_path


async def generate_audio(text: str, model_path: Path, config_path: Path) -> AsyncIterator[bytes]:
  # Prefer piper-tts Python module if available; fallback to CLI
  try:
    import piper
    synthesis = piper.PiperVoice(str(model_path), config_path=str(config_path))
    for chunk in synthesis.synthesize_stream_raw(text.strip() + "\n"):
      yield chunk
    return
  except Exception:
    pass

  cmd = [
    "piper",
    "--model",
    str(model_path),
    "--config",
    str(config_path),
    "--output-raw"
  ]
  process = await asyncio.create_subprocess_exec(
    *cmd,
    stdin=asyncio.subprocess.PIPE,
    stdout=asyncio.subprocess.PIPE,
    stderr=asyncio.subprocess.PIPE
  )

  assert process.stdin is not None
  process.stdin.write(text.strip().encode("utf-8") + b"\n")
  await process.stdin.drain()
  process.stdin.close()

  try:
    while True:
      chunk = await process.stdout.read(4096)
      if not chunk:
        break
      yield chunk
  finally:
    stderr = await process.stderr.read()
    if stderr:
      logger.debug("piper stderr: %s", stderr.decode("utf-8", errors="ignore"))
    await process.wait()


@app.post("/synthesize")
async def synthesize(body: SynthesisRequest):
  if not body.text:
    raise HTTPException(status_code=400, detail="Text is required")
  voice = body.voice or DEFAULT_VOICE
  try:
    model_path, config_path = resolve_voice(voice)
  except FileNotFoundError as exc:
    raise HTTPException(status_code=404, detail=str(exc)) from exc

  audio_stream = generate_audio(body.text, model_path, config_path)
  headers = {"X-Voice": voice}

  if body.format == "pcm16":
    media_type = "audio/L16"
  else:
    media_type = "audio/wav"

  return StreamingResponse(audio_stream, media_type=media_type, headers=headers)


@app.get("/voices")
def list_voices():
  voices = []
  for config_path in VOICE_DIR.glob("*.onnx.json"):
    try:
      data = json.loads(config_path.read_text())
    except json.JSONDecodeError:
      continue
    voices.append(
      {
        "id": config_path.stem.replace(".onnx", ""),
        "name": data.get("name"),
        "description": data.get("description"),
        "speaker_id": data.get("speaker_id")
      }
    )
  return JSONResponse(content={"voices": voices})


@app.get("/health")
def health():
  return {"status": "ok"}


def run():
  import uvicorn
  level_name = logging.getLevelName(logger.level).lower()
  if level_name not in {"critical", "error", "warning", "info", "debug", "trace"}:
    level_name = "info"

  uvicorn.run(app, host=HOST, port=PORT, log_level=level_name)


if __name__ == "__main__":
  run()
