# VocaAI Setup Guide 🚀

This guide will help you get VocaAI running from scratch with all the data, models, and services ready to go!

## Prerequisites

Before running the setup, make sure you have:

- **Node.js 18+** and **npm** - [Download here](https://nodejs.org/)
- **Docker** and **Docker Compose** - [Download here](https://docs.docker.com/get-docker/)
- **Git** - [Download here](https://git-scm.com/)
- **Internet connection** (for downloading AI models)

## Quick Start (Recommended) ⚡

For the fastest setup, run this single command:

```bash
bash scripts/complete-setup.sh
```

This will:
- ✅ Install all dependencies
- ✅ Download all AI models (~700MB)
- ✅ Seed the database with sample data
- ✅ Start all services
- ✅ Open the web interface

## What Gets Set Up

### 1. **Dependencies**
- Node.js packages for frontend and backend
- Docker containers for all AI services

### 2. **AI Models Downloaded**
- **TinyLlama 1.1B** - The conversation AI brain (~640MB)
- **Vosk Model** - Speech recognition (~40MB)
- **Piper Voice (Amy)** - Text-to-speech (~20MB)
- **MiniLM Embeddings** - Smart search (~50MB)

### 3. **Sample Data Seeded**
- 25 mock customers with contact info
- 200 sample orders with tracking
- FAQ questions and answers
- Company policies and procedures
- 3 conversation scenarios (E-commerce, Banking, Travel)
- Knowledge base for RAG system

### 4. **Services Started**
- 🌐 **Frontend** - Web interface (port 3000)
- 🔧 **API** - Main orchestrator (port 8080)
- 🎤 **STT** - Speech-to-text (port 9000)
- 🗣️ **TTS** - Text-to-speech (port 9010)
- 🧠 **LLM** - AI conversation (port 8081)
- 🔍 **Embeddings** - Smart search (port 9020)

## Alternative Setup Methods

### Method 1: Complete Setup (Full Control)
```bash
# Run with all steps and progress info
bash scripts/complete-setup.sh

# Run in background (detached mode)
bash scripts/complete-setup.sh --detach
```

### Method 2: Quick Start (If Models Exist)
```bash
# If you already have models downloaded
bash scripts/quick-start.sh
```

### Method 3: Manual Setup
```bash
# 1. Install dependencies
npm run install

# 2. Seed database
cd app/api && npm run seed

# 3. Download models manually (see Models section below)

# 4. Start services
cd app && docker compose up --build
```

## Manual Model Downloads

If you prefer to download models manually:

### LLM Model (TinyLlama)
```bash
mkdir -p models/llm
curl -L -o models/llm/TinyLlama-1.1B-Chat-v1.0.Q4_K_M.gguf \
  https://huggingface.co/TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF/resolve/main/tinyllama-1.1b-chat-v1.0.Q4_K_M.gguf
```

### Speech Recognition (Vosk)
```bash
mkdir -p models/whisper
cd models/whisper
curl -L -o vosk-model-small-en-us-0.15.zip \
  https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
unzip vosk-model-small-en-us-0.15.zip
rm vosk-model-small-en-us-0.15.zip
```

### Text-to-Speech (Piper)
```bash
mkdir -p models/piper
curl -L -o models/piper/en_US-amy-medium.onnx \
  https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/amy/medium/en_US-amy-medium.onnx
curl -L -o models/piper/en_US-amy-medium.onnx.json \
  https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/amy/medium/en_US-amy-medium.onnx.json
```

### Embeddings Model (MiniLM)
```bash
mkdir -p models/embeddings/all-MiniLM-L6-v2
cd models/embeddings/all-MiniLM-L6-v2

# Download all required files
curl -L -o config.json https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/config.json
curl -L -o pytorch_model.bin https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/pytorch_model.bin
curl -L -o sentence_bert_config.json https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/sentence_bert_config.json
curl -L -o special_tokens_map.json https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/special_tokens_map.json
curl -L -o tokenizer_config.json https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/tokenizer_config.json
curl -L -o tokenizer.json https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/tokenizer.json
curl -L -o vocab.txt https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/vocab.txt

# Download ONNX model
mkdir -p onnx
curl -L -o onnx/model.onnx https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/onnx/model.onnx
```

## After Setup

Once everything is running:

1. **Open your browser** to http://localhost:3000
2. **Select a scenario** (E-commerce, Banking, or Travel)
3. **Enter a customer name** (optional)
4. **Click "Start Call"**
5. **Allow microphone access** when prompted
6. **Start talking!** 🎤

## Troubleshooting

### Common Issues

**"Models not found" error:**
- Make sure you downloaded all models to the correct directories
- Check that file names match exactly (case-sensitive)

**"Port already in use" error:**
- Stop other services using ports 3000, 8080, 8081, 9000, 9010, or 9020
- Or modify the ports in `docker-compose.yml`

**"Docker not found" error:**
- Install Docker Desktop and make sure it's running
- On Linux, you may need to add your user to the docker group

**"Permission denied" error:**
- Make sure the scripts are executable: `chmod +x scripts/*.sh`
- On Windows, use Git Bash or WSL

**"Out of memory" error:**
- The AI models need at least 4GB RAM
- Close other applications to free up memory
- Consider using a smaller model

### Getting Help

- Check the logs: `docker compose logs` (in the `app` directory)
- Verify all services are running: `docker compose ps`
- Test individual services using the health endpoints listed above

## What's Included

### Sample Data
- **25 customers** with names, emails, and phone numbers
- **200 orders** with realistic tracking information
- **FAQ database** with common customer questions
- **Policy documents** for returns, shipping, and refunds
- **3 scenarios** with different AI personalities

### AI Capabilities
- **Real-time speech recognition** (English)
- **Natural conversation AI** with context awareness
- **Smart information retrieval** using RAG
- **Text-to-speech** with natural voice
- **Multi-scenario support** for different use cases

## Next Steps

After setup, you can:
- **Customize scenarios** in the admin console
- **Add your own knowledge base** documents
- **Modify AI responses** by editing the system prompts
- **Add new conversation flows** for different business needs
- **Integrate with your existing systems** via the API

Happy chatting! 🤖💬
