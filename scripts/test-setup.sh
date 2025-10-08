#!/usr/bin/env bash
set -euo pipefail

# VocaAI Setup Test Script
# Tests if all services are running and accessible
# Usage: bash scripts/test-setup.sh

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${BLUE}[TEST]${NC} $1"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

# Test if a service is responding
test_service() {
    local name="$1"
    local url="$2"
    local expected_status="${3:-200}"
    
    print_status "Testing $name at $url"
    
    if curl -s -o /dev/null -w "%{http_code}" "$url" | grep -q "$expected_status"; then
        print_success "$name is responding"
        return 0
    else
        print_error "$name is not responding"
        return 1
    fi
}

# Test if a file exists
test_file() {
    local name="$1"
    local path="$2"
    
    print_status "Checking $name at $path"
    
    if [[ -f "$path" ]]; then
        print_success "$name exists"
        return 0
    else
        print_error "$name not found"
        return 1
    fi
}

# Test if a directory exists
test_directory() {
    local name="$1"
    local path="$2"
    
    print_status "Checking $name at $path"
    
    if [[ -d "$path" ]]; then
        print_success "$name exists"
        return 0
    else
        print_error "$name not found"
        return 1
    fi
}

# Main test function
main() {
    echo "🧪 VocaAI Setup Test"
    echo "===================="
    echo ""
    
    local failed_tests=0
    
    # Test 1: Check if models exist
    print_status "Testing AI models..."
    echo ""
    
    test_file "TinyLlama LLM model" "$REPO_ROOT/models/llm/TinyLlama-1.1B-Chat-v1.0.Q4_K_M.gguf" || ((failed_tests++))
    test_file "Piper TTS model" "$REPO_ROOT/models/piper/en_US-amy-medium.onnx" || ((failed_tests++))
    test_file "Piper TTS config" "$REPO_ROOT/models/piper/en_US-amy-medium.onnx.json" || ((failed_tests++))
    test_directory "Vosk STT model" "$REPO_ROOT/models/whisper/vosk-model-small-en-us-0.15" || ((failed_tests++))
    test_directory "Embeddings model" "$REPO_ROOT/models/embeddings/all-MiniLM-L6-v2" || ((failed_tests++))
    
    echo ""
    
    # Test 2: Check if database exists and has data
    print_status "Testing database..."
    echo ""
    
    if [[ -f "$REPO_ROOT/app/db/vocaai.db" ]]; then
        print_success "Database file exists"
        
        # Check if database has data
        local user_count=$(sqlite3 "$REPO_ROOT/app/db/vocaai.db" "SELECT COUNT(*) FROM users;" 2>/dev/null || echo "0")
        local order_count=$(sqlite3 "$REPO_ROOT/app/db/vocaai.db" "SELECT COUNT(*) FROM orders;" 2>/dev/null || echo "0")
        
        if [[ "$user_count" -gt 0 ]]; then
            print_success "Database has $user_count users"
        else
            print_error "Database is empty (no users found)"
            ((failed_tests++))
        fi
        
        if [[ "$order_count" -gt 0 ]]; then
            print_success "Database has $order_count orders"
        else
            print_error "Database is empty (no orders found)"
            ((failed_tests++))
        fi
    else
        print_error "Database file not found"
        ((failed_tests++))
    fi
    
    echo ""
    
    # Test 3: Check if services are running
    print_status "Testing running services..."
    echo ""
    
    # Wait a moment for services to start
    sleep 2
    
    test_service "Frontend" "http://localhost:3000" || ((failed_tests++))
    test_service "API" "http://localhost:8080/health" || ((failed_tests++))
    test_service "TTS Service" "http://localhost:9010/health" || ((failed_tests++))
    test_service "Embeddings Service" "http://localhost:9020/health" || ((failed_tests++))
    
    # Test WebSocket (STT) - this is trickier to test with curl
    print_status "Testing STT WebSocket..."
    if nc -z localhost 9000 2>/dev/null; then
        print_success "STT WebSocket port is open"
    else
        print_error "STT WebSocket port is not accessible"
        ((failed_tests++))
    fi
    
    # Test LLM service
    print_status "Testing LLM Service..."
    if nc -z localhost 8081 2>/dev/null; then
        print_success "LLM service port is open"
    else
        print_error "LLM service port is not accessible"
        ((failed_tests++))
    fi
    
    echo ""
    
    # Final results
    if [[ $failed_tests -eq 0 ]]; then
        echo "🎉 All tests passed! VocaAI is ready to use."
        echo ""
        echo "🌐 Open your browser to: http://localhost:3000"
        echo "📋 Check the admin console at: http://localhost:3000/console"
        echo ""
        print_success "Setup is complete and working correctly!"
    else
        echo "❌ $failed_tests test(s) failed."
        echo ""
        echo "Troubleshooting tips:"
        echo "1. Make sure all services are running: cd app && docker compose ps"
        echo "2. Check service logs: cd app && docker compose logs"
        echo "3. Verify models are downloaded correctly"
        echo "4. Try running the setup script again: bash scripts/complete-setup.sh"
        echo ""
        print_error "Some issues need to be resolved before VocaAI can work properly."
        exit 1
    fi
}

# Run main function
main "$@"
