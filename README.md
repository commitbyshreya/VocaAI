# VocaAI

EchoCart Care is a local-first realtime voice support assistant. It combines browser speech capture, on-device transcription and synthesis, a retrieval-augmented LLM orchestrator, and an admin console for scenarios and transcripts. Everything runs on free, offline-ready components.

## Features

- Realtime browser call experience with live captions, agent responses, and streamed audio playback.
- Local speech-to-text (Vosk) microservice with streaming WebSocket API.
- Retrieval-augmented generation powered by llama.cpp, FAISS, and SQLite seed data.
- Piper-based TTS microservice for low-latency PCM output.
- Admin console to manage scenarios and inspect transcripts.
- Docker Compose stack to launch all services (frontend, API, STT, TTS, LLM, embeddings) on CPU-only machines.

## Repository Layout

```
app/
  api/             # Node.js + TypeScript backend (Express, WebSocket, orchestrator)
  frontend/        # Next.js interface for call UX and admin console
  services/
    stt-whisper/   # Vosk WebSocket server
    tts-piper/     # Piper FastAPI wrapper
    llm/           # llama.cpp server Docker wrapper
    embeddings/    # FAISS + MiniLM embedding service
  db/              # SQLite migrations and database files
  rag/             # Seed RAG documents & demo conversations
  docker-compose.yml
```

## Prerequisites

- Node.js 18+
- Docker + Docker Compose
- Python 3.11 (for local development outside containers)

### Download Required Models

Create a `models/` directory at repository root and add the following assets (paths match docker-compose mounts):

| Component | Model | Source | Destination |
|-----------|-------|--------|-------------|
| STT       | `vosk-model-small-en-us-0.15` | [Vosk Models](https://alphacephei.com/vosk/models) | `models/whisper/vosk-model-small-en-us-0.15/` |
| TTS       | `en_US-amy-medium` voice | [Piper Voices](https://github.com/rhasspy/piper/releases) | `models/piper/en_US-amy-medium.onnx` & `.onnx.json` |
| LLM       | Llama 3 8B Instruct `Q4_K_M` | [Meta Llama 3](https://llama.meta.com/) via community mirrors | `models/llm/llama3-8b-instruct.Q4_K_M.gguf` |
| Embeddings | `all-MiniLM-L6-v2` (ONNX export) | [Sentence Transformers](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | `models/embeddings/all-MiniLM-L6-v2/` |

Place each model under the indicated directory. The Docker services mount these paths directly.

## Setup

```bash
# Install frontend and API dependencies
npm run install

# Seed the SQLite database with mock data
(cd app/api && npm run seed)
```

## Running the Stack

```bash
cd app
docker compose up --build
```

Services:
- Frontend: http://localhost:3000
- API & realtime gateway: http://localhost:8080
- STT WebSocket: ws://localhost:9000/stream
- TTS service: http://localhost:9010/voices
- LLM server (llama.cpp): http://localhost:8081
- Embeddings service: http://localhost:9020

## Local Development

```bash
# Backend
cd app/api
npm run dev

# Frontend
cd ../frontend
npm run dev
```

Set environment variables as needed:

```bash
# app/api/.env example
API_PORT=8080
SQLITE_PATH=./db/vocaai.db
STT_WS_URL=ws://localhost:9000/stream
TTS_URL=http://localhost:9010
LLM_URL=http://localhost:8081/completion
EMB_URL=http://localhost:9020
```

Frontend expects:

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
NEXT_PUBLIC_REALTIME_BASE=ws://localhost:8080
```

## Testing

```bash
npm run test        # runs API + frontend unit tests
cd app/api && npm run test
cd app/frontend && npm run test
```

## Workflows

1. **Start Call**: Customer clicks *Start Call*. Browser captures mic audio (48 kHz) and streams downsampled PCM16 (16 kHz) over WebSocket to `/rt`.
2. **STT**: The API forwards audio to the Vosk service, returning partial transcriptions (<800 ms latency) streamed back to the browser.
3. **Orchestrator**: Final utterances trigger the Node orchestrator which:
   - Detects intent & slots.
   - Pulls order data from SQLite and retrieves relevant policy/FAQ passages via the embeddings service (FAISS).
   - Calls llama.cpp with system prompt + RAG context. Output is strictly JSON (`reply`, `shouldSpeak`).
4. **TTS**: Piper generates audio streamed back to the browser (~1.5 s first-chunk target) for playback.
5. **Admin Console**: Accessible at `/console` for scenario management and transcript downloads.

## RAG & Data Maintenance

- `app/api/scripts/seed.mjs`: Regenerates users, orders, scenarios, and knowledge sources.
- `POST /api/rag/reindex` with `{ "namespace": "policy" }` or `{ "namespace": "faq" }` instructs the embeddings service to rebuild FAISS indexes from SQLite `knowledge_sources`.
- Knowledge documents live in SQLite; add more rows and reindex.

## Troubleshooting

- **No audio**: Confirm mic permissions and that the TTS Piper model is present.
- **STT latency spikes**: Switch to Whisper small by mounting whisper.cpp binary and adjusting the STT service Dockerfile.
- **LLM responses empty**: Ensure llama.cpp model path is correct and the server exposes `/completion`.
- **Embeddings errors**: Verify the ONNX model directory exists and contains `config.json` & `model.onnx` files.

## Roadmap

- WebRTC uplink/downlink as the default with WebSocket fallback.
- Expanded analytics dashboard (AHT, sentiment trendlines).
- Multi-bot transfer simulation.
- Additional language models and scenario packs.

## License

MIT © 2024 EchoCart Care contributors.
