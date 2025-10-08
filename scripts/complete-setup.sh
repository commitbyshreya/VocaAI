#!/usr/bin/env bash
set -euo pipefail

# VocaAI Complete Setup Script
# This script sets up everything needed to run VocaAI from scratch
# Usage: bash scripts/complete-setup.sh [--detach]

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DETACH_FLAG=""
if [[ ${1:-} == "--detach" ]]; then
  DETACH_FLAG="-d"
fi

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[$(date +'%H:%M:%S')]${NC} $1"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if required tools are installed
check_dependencies() {
    print_status "Checking system dependencies..."
    
    local missing_deps=()
    
    if ! command -v node &> /dev/null; then
        missing_deps+=("node")
    fi
    
    if ! command -v npm &> /dev/null; then
        missing_deps+=("npm")
    fi
    
    if ! command -v docker &> /dev/null; then
        missing_deps+=("docker")
    fi
    
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        missing_deps+=("docker-compose")
    fi
    
    if ! command -v curl &> /dev/null; then
        missing_deps+=("curl")
    fi
    
    if [ ${#missing_deps[@]} -ne 0 ]; then
        print_error "Missing required dependencies: ${missing_deps[*]}"
        echo "Please install the missing dependencies and run this script again."
        echo ""
        echo "Installation guides:"
        echo "- Node.js & npm: https://nodejs.org/"
        echo "- Docker: https://docs.docker.com/get-docker/"
        echo "- Docker Compose: https://docs.docker.com/compose/install/"
        exit 1
    fi
    
    print_success "All dependencies are installed"
}

# Download model with progress bar
download_model() {
    local url="$1"
    local output_path="$2"
    local model_name="$3"
    
    if [[ -f "$output_path" ]]; then
        print_success "$model_name already exists"
        return 0
    fi
    
    print_status "Downloading $model_name..."
    echo "URL: $url"
    echo "Saving to: $output_path"
    
    # Create directory if it doesn't exist
    mkdir -p "$(dirname "$output_path")"
    
    # Download with progress bar
    if curl -L --progress-bar -o "$output_path" "$url"; then
        print_success "$model_name downloaded successfully"
    else
        print_error "Failed to download $model_name"
        return 1
    fi
}

# Download and extract Vosk model
download_vosk_model() {
    local model_dir="$REPO_ROOT/models/whisper/vosk-model-small-en-us-0.15"
    local model_zip="$REPO_ROOT/models/whisper/vosk-model-small-en-us-0.15.zip"
    
    if [[ -d "$model_dir" ]]; then
        print_success "Vosk model already exists"
        return 0
    fi
    
    print_status "Downloading Vosk speech recognition model..."
    echo "This is a large download (~40MB) - please be patient"
    
    mkdir -p "$(dirname "$model_dir")"
    
    if curl -L --progress-bar -o "$model_zip" \
        "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip"; then
        
        print_status "Extracting Vosk model..."
        cd "$(dirname "$model_dir")"
        unzip -q "$model_zip"
        rm "$model_zip"
        print_success "Vosk model extracted successfully"
    else
        print_error "Failed to download Vosk model"
        return 1
    fi
}

# Download embeddings model
download_embeddings_model() {
    local model_dir="$REPO_ROOT/models/embeddings/all-MiniLM-L6-v2"
    
    if [[ -d "$model_dir" ]]; then
        print_success "Embeddings model already exists"
        return 0
    fi
    
    print_status "Downloading embeddings model..."
    echo "This will download several files for the MiniLM model"
    
    mkdir -p "$model_dir"
    
    # Download all required files for the embeddings model
    local base_url="https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main"
    local files=(
        "config.json"
        "pytorch_model.bin"
        "sentence_bert_config.json"
        "special_tokens_map.json"
        "tokenizer_config.json"
        "tokenizer.json"
        "vocab.txt"
    )
    
    for file in "${files[@]}"; do
        local file_url="$base_url/$file"
        local file_path="$model_dir/$file"
        
        if [[ ! -f "$file_path" ]]; then
            print_status "Downloading $file..."
            if ! curl -L --progress-bar -o "$file_path" "$file_url"; then
                print_error "Failed to download $file"
                return 1
            fi
        fi
    done
    
    # Download ONNX model
    local onnx_dir="$model_dir/onnx"
    mkdir -p "$onnx_dir"
    
    if [[ ! -f "$onnx_dir/model.onnx" ]]; then
        print_status "Downloading ONNX model..."
        if ! curl -L --progress-bar -o "$onnx_dir/model.onnx" \
            "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/onnx/model.onnx"; then
            print_error "Failed to download ONNX model"
            return 1
        fi
    fi
    
    print_success "Embeddings model downloaded successfully"
}

# Main setup process
main() {
    echo "🚀 VocaAI Complete Setup Script"
    echo "================================"
    echo ""
    
    # Step 1: Check dependencies
    check_dependencies
    
    # Step 2: Install Node.js dependencies
    print_status "Installing Node.js dependencies..."
    (cd "$REPO_ROOT" && npm run install)
    print_success "Dependencies installed"
    
    # Step 3: Seed the database
    print_status "Seeding SQLite database with sample data..."
    (cd "$REPO_ROOT/app/api" && npm run seed)
    print_success "Database seeded with sample data"
    
    # Step 4: Create models directory structure
    print_status "Creating models directory structure..."
    mkdir -p "$REPO_ROOT/models"/{llm,piper,whisper,embeddings}
    print_success "Models directories created"
    
    # Step 5: Download all required models
    print_status "Downloading AI models..."
    echo "This may take several minutes depending on your internet connection"
    echo ""
    
    # Download LLM model
    download_model \
        "https://huggingface.co/TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF/resolve/main/tinyllama-1.1b-chat-v1.0.Q4_K_M.gguf" \
        "$REPO_ROOT/models/llm/TinyLlama-1.1B-Chat-v1.0.Q4_K_M.gguf" \
        "TinyLlama LLM model"
    
    # Download Piper TTS voice
    download_model \
        "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/amy/medium/en_US-amy-medium.onnx" \
        "$REPO_ROOT/models/piper/en_US-amy-medium.onnx" \
        "Piper TTS voice model"
    
    download_model \
        "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/amy/medium/en_US-amy-medium.onnx.json" \
        "$REPO_ROOT/models/piper/en_US-amy-medium.onnx.json" \
        "Piper TTS voice config"
    
    # Download Vosk STT model
    download_vosk_model
    
    # Download embeddings model
    download_embeddings_model
    
    print_success "All models downloaded successfully"
    
    # Step 6: Build and start Docker services
    print_status "Building and starting Docker services..."
    echo "This will build all the microservices and start them"
    echo ""
    
    (cd "$REPO_ROOT/app" && docker compose up --build $DETACH_FLAG)
    
    # Step 7: Final status
    echo ""
    echo "🎉 VocaAI Setup Complete!"
    echo "========================="
    echo ""
    print_success "All services are now running:"
    echo "  🌐 Frontend:     http://localhost:3000"
    echo "  🔧 API:          http://localhost:8080/health"
    echo "  🎤 STT Service:  ws://localhost:9000/stream"
    echo "  🗣️  TTS Service:  http://localhost:9010/health"
    echo "  🧠 LLM Service:  http://localhost:8081"
    echo "  🔍 Embeddings:   http://localhost:9020/health"
    echo ""
    echo "📋 What's included:"
    echo "  ✅ Sample customer orders and data"
    echo "  ✅ FAQ and policy documents"
    echo "  ✅ Multiple conversation scenarios"
    echo "  ✅ Pre-configured AI models"
    echo "  ✅ Real-time speech recognition"
    echo "  ✅ Natural text-to-speech"
    echo "  ✅ Smart conversation AI"
    echo ""
    echo "🚀 Ready to use! Open http://localhost:3000 in your browser"
    echo ""
    
    if [[ -z "$DETACH_FLAG" ]]; then
        echo "Press Ctrl+C to stop all services"
    else
        echo "Services are running in the background"
        echo "To stop: cd app && docker compose down"
    fi
}

# Run main function
main "$@"
