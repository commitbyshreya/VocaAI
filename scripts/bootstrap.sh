#!/usr/bin/env bash
set -euo pipefail

# Usage: bash scripts/bootstrap.sh [--detach]
# - Installs dependencies (API + frontend)
# - Seeds the SQLite DB
# - Downloads required models if missing (TinyLlama + Piper voice)
# - Builds and starts the full Docker stack

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DETACH_FLAG=""
if [[ ${1:-} == "--detach" ]]; then
  DETACH_FLAG="-d"
fi

echo "[1/5] Installing dependencies..."
(cd "$REPO_ROOT" && npm run install)

echo "[2/5] Seeding SQLite database (if script exists)..."
(cd "$REPO_ROOT/app/api" && npm run seed || true)

echo "[3/5] Ensuring required models are present..."
mkdir -p "$REPO_ROOT/models/llm" "$REPO_ROOT/models/piper"

LLM_PATH="$REPO_ROOT/models/llm/TinyLlama-1.1B-Chat-v1.0.Q4_K_M.gguf"
if [[ ! -f "$LLM_PATH" ]]; then
  echo "  - Downloading TinyLlama GGUF (≈640MB) ..."
  curl -L -o "$LLM_PATH" \
    https://huggingface.co/TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF/resolve/main/tinyllama-1.1b-chat-v1.0.Q4_K_M.gguf
else
  echo "  - LLM model already present."
fi

PIPER_ONNX="$REPO_ROOT/models/piper/en_US-amy-medium.onnx"
PIPER_CFG="$REPO_ROOT/models/piper/en_US-amy-medium.onnx.json"
if [[ ! -f "$PIPER_ONNX" || ! -f "$PIPER_CFG" ]]; then
  echo "  - Downloading Piper voice (en_US-amy-medium) ..."
  curl -L -o "$PIPER_ONNX" \
    https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/amy/medium/en_US-amy-medium.onnx
  curl -L -o "$PIPER_CFG" \
    https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/amy/medium/en_US-amy-medium.onnx.json
else
  echo "  - Piper voice already present."
fi

echo "[4/5] Building & starting Docker services..."
(cd "$REPO_ROOT/app" && docker compose up --build $DETACH_FLAG)

echo "[5/5] Services are up."
echo "  - Frontend:   http://localhost:3000"
echo "  - API:        http://localhost:8080/health"
echo "  - TTS:        http://localhost:9010/health"
echo "  - STT WS:     ws://localhost:9000/stream"
echo "  - LLM:        http://localhost:8081"


