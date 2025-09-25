#!/bin/bash

# RAG Kitchen Setup Script
# This script sets up the development environment for RAG Kitchen

set -e

echo "🔥 Setting up RAG Kitchen development environment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

# Check if required tools are installed
check_requirements() {
    print_step "Checking requirements..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ and try again."
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node --version)"
        exit 1
    fi
    print_status "Node.js $(node --version) ✓"
    
    # Check pnpm
    if ! command -v pnpm &> /dev/null; then
        print_warning "pnpm is not installed. Installing pnpm..."
        npm install -g pnpm
    fi
    print_status "pnpm $(pnpm --version) ✓"
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_warning "Docker is not installed. You'll need Docker to run Qdrant and Typesense."
        print_warning "Please install Docker from https://docs.docker.com/get-docker/"
    else
        print_status "Docker $(docker --version | cut -d' ' -f3 | cut -d',' -f1) ✓"
    fi
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        print_warning "Docker Compose is not available. You'll need it to run the full stack."
    else
        print_status "Docker Compose ✓"
    fi
}

# Install dependencies
install_dependencies() {
    print_step "Installing dependencies..."
    
    if [ -f "pnpm-lock.yaml" ]; then
        pnpm install --frozen-lockfile
    else
        pnpm install
    fi
    
    print_status "Dependencies installed ✓"
}

# Set up environment variables
setup_environment() {
    print_step "Setting up environment variables..."
    
    if [ ! -f ".env" ]; then
        if [ -f "env.example" ]; then
            cp env.example .env
            print_status "Created .env from env.example"
            print_warning "Please edit .env and add your API keys:"
            print_warning "  - OPENAI_API_KEY (required for embeddings and generation)"
            print_warning "  - Other optional configurations"
        else
            print_error "env.example file not found!"
            exit 1
        fi
    else
        print_status ".env file already exists ✓"
    fi
}

# Start Docker services
start_docker_services() {
    print_step "Starting Docker services..."
    
    if command -v docker &> /dev/null; then
        if docker info &> /dev/null; then
            print_status "Starting Qdrant and Typesense..."
            docker compose up -d qdrant typesense
            
            # Wait for services to be ready
            print_status "Waiting for services to start..."
            sleep 10
            
            # Check if services are healthy
            if curl -s http://localhost:6333/health &> /dev/null; then
                print_status "Qdrant is running ✓"
            else
                print_warning "Qdrant may not be ready yet. Check with: docker compose logs qdrant"
            fi
            
            if curl -s http://localhost:8108/health &> /dev/null; then
                print_status "Typesense is running ✓"
            else
                print_warning "Typesense may not be ready yet. Check with: docker compose logs typesense"
            fi
        else
            print_warning "Docker daemon is not running. Please start Docker and run this script again."
        fi
    else
        print_warning "Docker is not installed. Skipping Docker services setup."
    fi
}

# Build packages
build_packages() {
    print_step "Building packages..."
    pnpm build
    print_status "Packages built ✓"
}

# Load demo data
load_demo_data() {
    print_step "Loading demo data..."
    
    # Check if API is configured
    if grep -q "your_openai_api_key_here" .env 2>/dev/null; then
        print_warning "OpenAI API key not configured. Skipping demo data loading."
        print_warning "Please add your OpenAI API key to .env and run: pnpm data:ingest"
        return
    fi
    
    # Try to load demo data
    if pnpm data:ingest 2>/dev/null; then
        print_status "Demo data loaded ✓"
    else
        print_warning "Failed to load demo data. You can try manually with: pnpm data:ingest"
    fi
}

# Run health check
health_check() {
    print_step "Running health check..."
    
    # Start API in background for health check
    pnpm --filter @rag-kitchen/api dev &
    API_PID=$!
    
    # Wait for API to start
    sleep 5
    
    # Check API health
    if curl -s http://localhost:8787/health &> /dev/null; then
        print_status "API health check passed ✓"
    else
        print_warning "API health check failed. Check logs for details."
    fi
    
    # Stop background API
    kill $API_PID 2>/dev/null || true
    wait $API_PID 2>/dev/null || true
}

# Print next steps
print_next_steps() {
    echo ""
    echo "🎉 RAG Kitchen setup complete!"
    echo ""
    echo "Next steps:"
    echo "1. Edit .env and add your OpenAI API key"
    echo "2. Start the development servers:"
    echo "   ${BLUE}pnpm dev${NC}"
    echo ""
    echo "3. Open your browser:"
    echo "   - Web UI: ${BLUE}http://localhost:3000${NC}"
    echo "   - API: ${BLUE}http://localhost:8787${NC}"
    echo "   - Health: ${BLUE}http://localhost:8787/health${NC}"
    echo ""
    echo "4. Load demo data (after configuring API key):"
    echo "   ${BLUE}pnpm data:ingest${NC}"
    echo ""
    echo "5. Run evaluation:"
    echo "   ${BLUE}pnpm eval:baseline${NC}"
    echo ""
    echo "Docker services:"
    echo "   - Qdrant: ${BLUE}http://localhost:6333${NC}"
    echo "   - Typesense: ${BLUE}http://localhost:8108${NC}"
    echo ""
    echo "Useful commands:"
    echo "   - ${BLUE}pnpm docker:up${NC}    # Start all Docker services"
    echo "   - ${BLUE}pnpm docker:down${NC}  # Stop all Docker services"
    echo "   - ${BLUE}pnpm test${NC}         # Run tests"
    echo "   - ${BLUE}pnpm lint${NC}         # Run linting"
    echo ""
    echo "For more information, see README.md"
    echo ""
}

# Main execution
main() {
    echo "🔥 RAG Kitchen Setup"
    echo "===================="
    echo ""
    
    check_requirements
    install_dependencies
    setup_environment
    start_docker_services
    build_packages
    
    # Only try to load demo data if Docker services are running
    if curl -s http://localhost:6333/health &> /dev/null && curl -s http://localhost:8108/health &> /dev/null; then
        load_demo_data
        health_check
    fi
    
    print_next_steps
}

# Handle script arguments
case "${1:-}" in
    "--skip-docker")
        print_status "Skipping Docker services setup"
        check_requirements() {
            print_step "Checking requirements..."
            # Node.js and pnpm checks only
            if ! command -v node &> /dev/null; then
                print_error "Node.js is not installed."
                exit 1
            fi
            if ! command -v pnpm &> /dev/null; then
                print_warning "pnpm is not installed. Installing..."
                npm install -g pnpm
            fi
        }
        start_docker_services() { :; }  # No-op
        ;;
    "--help"|"-h")
        echo "RAG Kitchen Setup Script"
        echo ""
        echo "Usage: $0 [options]"
        echo ""
        echo "Options:"
        echo "  --skip-docker    Skip Docker services setup"
        echo "  --help, -h       Show this help message"
        echo ""
        exit 0
        ;;
esac

# Run main function
main
