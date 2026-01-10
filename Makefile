# PageGrabb Chrome Extension Makefile
# ===================================

.PHONY: all install build build-prod build-watch test test-watch test-coverage lint clean package help

# Default target
all: install build test

# Install dependencies
install:
	@echo "📦 Installing dependencies..."
	npm install

# Development build
build:
	@echo "🔨 Building extension (development)..."
	npm run build

# Production build (minified)
build-prod:
	@echo "🔨 Building extension (production)..."
	npm run build:prod

# Watch mode for development
build-watch:
	@echo "👀 Watching for changes..."
	npm run build:watch

# Run all tests
test:
	@echo "🧪 Running tests..."
	npm test

# Run tests in watch mode
test-watch:
	@echo "🧪 Running tests in watch mode..."
	npm run test:watch

# Run tests with coverage report
test-coverage:
	@echo "📊 Running tests with coverage..."
	npm run test:coverage

# Run linter
lint:
	@echo "🔍 Running linter..."
	npm run lint

# Clean build artifacts
clean:
	@echo "🧹 Cleaning build artifacts..."
	rm -rf dist/
	rm -rf coverage/
	rm -rf node_modules/
	rm -f *.zip

# Clean only build output (keep node_modules)
clean-build:
	@echo "🧹 Cleaning build output..."
	rm -rf dist/
	rm -f *.zip

# Package extension for distribution
package: build-prod
	@echo "📦 Packaging extension..."
	npm run package

# Development setup (install + build + test)
dev-setup: install build test
	@echo "✅ Development environment ready!"

# Quick rebuild and test
quick: build test
	@echo "✅ Quick build and test complete!"

# Generate icons (open in browser)
icons:
	@echo "🎨 Opening icon generator..."
	open scripts/generate-icons.html || xdg-open scripts/generate-icons.html 2>/dev/null || echo "Open scripts/generate-icons.html in your browser"

# Show extension size
size: build-prod
	@echo "📏 Extension size:"
	@du -sh dist/
	@echo "\n📁 File sizes:"
	@find dist -type f -exec ls -lh {} \; | awk '{print $$5, $$9}'

# Validate manifest.json
validate-manifest:
	@echo "✅ Validating manifest.json..."
	@node -e "const m = require('./manifest.json'); console.log('Name:', m.name); console.log('Version:', m.version); console.log('Manifest Version:', m.manifest_version);"

# Show help
help:
	@echo "PageGrabb Makefile Commands"
	@echo "=========================="
	@echo ""
	@echo "  make install        - Install npm dependencies"
	@echo "  make build          - Development build"
	@echo "  make build-prod     - Production build (minified)"
	@echo "  make build-watch    - Watch mode for development"
	@echo "  make test           - Run all tests"
	@echo "  make test-watch     - Run tests in watch mode"
	@echo "  make test-coverage  - Run tests with coverage report"
	@echo "  make lint           - Run ESLint"
	@echo "  make clean          - Remove all build artifacts and node_modules"
	@echo "  make clean-build    - Remove build artifacts only"
	@echo "  make package        - Build and package for distribution"
	@echo "  make dev-setup      - Full development setup"
	@echo "  make quick          - Quick rebuild and test"
	@echo "  make icons          - Open icon generator"
	@echo "  make size           - Show extension size"
	@echo "  make validate-manifest - Validate manifest.json"
	@echo "  make help           - Show this help message"
	@echo ""
	@echo "Development workflow:"
	@echo "  1. make dev-setup   - Initial setup"
	@echo "  2. make build-watch - Start development (in one terminal)"
	@echo "  3. make test-watch  - Run tests (in another terminal)"
	@echo "  4. make package     - Package for distribution"
