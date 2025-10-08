# VocaAI Makefile
# Easy commands for setup and management

.PHONY: help setup quick-start test clean stop start logs status

# Default target
help:
	@echo "VocaAI - AI Voice Assistant"
	@echo "=========================="
	@echo ""
	@echo "Available commands:"
	@echo "  make setup        - Complete setup (downloads models, installs deps, starts services)"
	@echo "  make quick-start  - Quick start (if models already exist)"
	@echo "  make test         - Test if everything is working"
	@echo "  make start        - Start all services"
	@echo "  make stop         - Stop all services"
	@echo "  make restart      - Restart all services"
	@echo "  make logs         - Show service logs"
	@echo "  make status       - Show service status"
	@echo "  make clean        - Clean up (stop services, remove containers)"
	@echo "  make clean-all    - Clean everything (including models and database)"
	@echo ""
	@echo "Quick start: make setup"

# Complete setup with everything
setup:
	@echo "🚀 Starting complete VocaAI setup..."
	bash scripts/complete-setup.sh

# Quick start (assumes models exist)
quick-start:
	@echo "⚡ Quick starting VocaAI..."
	bash scripts/quick-start.sh

# Test setup
test:
	@echo "🧪 Testing VocaAI setup..."
	bash scripts/test-setup.sh

# Start services
start:
	@echo "▶️  Starting VocaAI services..."
	cd app && docker compose up -d

# Stop services
stop:
	@echo "⏹️  Stopping VocaAI services..."
	cd app && docker compose down

# Restart services
restart: stop start

# Show logs
logs:
	@echo "📋 Showing VocaAI service logs..."
	cd app && docker compose logs -f

# Show status
status:
	@echo "📊 VocaAI service status:"
	cd app && docker compose ps

# Clean up (stop and remove containers)
clean: stop
	@echo "🧹 Cleaning up containers..."
	cd app && docker compose down --volumes --remove-orphans

# Clean everything (including models and database)
clean-all: clean
	@echo "🧹 Cleaning everything (models, database, etc.)..."
	rm -rf models/
	rm -rf app/db/
	rm -rf app/rag/
	@echo "✅ Everything cleaned up"

# Install dependencies only
install:
	@echo "📦 Installing dependencies..."
	npm run install

# Seed database only
seed:
	@echo "🌱 Seeding database..."
	cd app/api && npm run seed

# Build services only
build:
	@echo "🔨 Building services..."
	cd app && docker compose build
