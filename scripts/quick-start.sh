#!/usr/bin/env bash
set -euo pipefail

# VocaAI Quick Start Script
# For users who just want to get up and running quickly
# Usage: bash scripts/quick-start.sh

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "🚀 VocaAI Quick Start"
echo "====================="
echo ""

# Check if models exist
if [[ ! -d "$REPO_ROOT/models" ]] || [[ -z "$(ls -A "$REPO_ROOT/models" 2>/dev/null)" ]]; then
    echo "📥 Models not found. Running complete setup first..."
    echo "This will download AI models (~700MB total)"
    echo ""
    read -p "Continue? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Setup cancelled."
        exit 1
    fi
    
    # Run the complete setup script
    bash "$REPO_ROOT/scripts/complete-setup.sh" --detach
else
    echo "✅ Models found. Starting services..."
    
    # Just start the services
    (cd "$REPO_ROOT/app" && docker compose up --build)
fi
