#!/bin/bash

# RAG Kitchen Development Script
# Quick start script for development

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}🔥 Starting RAG Kitchen Development Environment${NC}"
echo ""

# Check if .env exists
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}⚠️  .env file not found. Creating from template...${NC}"
    if [ -f "env.example" ]; then
        cp env.example .env
        echo -e "${YELLOW}📝 Please edit .env and add your OpenAI API key${NC}"
        echo ""
    fi
fi

# Start Docker services
echo -e "${BLUE}🐳 Starting Docker services...${NC}"
docker compose up -d qdrant typesense

# Wait for services
echo -e "${BLUE}⏳ Waiting for services to start...${NC}"
sleep 5

# Check service health
echo -e "${BLUE}🏥 Checking service health...${NC}"
if curl -s http://localhost:6333/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Qdrant is healthy${NC}"
else
    echo -e "${YELLOW}⚠️  Qdrant is not responding${NC}"
fi

if curl -s http://localhost:8108/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Typesense is healthy${NC}"
else
    echo -e "${YELLOW}⚠️  Typesense is not responding${NC}"
fi

echo ""
echo -e "${GREEN}🚀 Starting development servers...${NC}"
echo -e "${BLUE}API:${NC} http://localhost:8787"
echo -e "${BLUE}Web:${NC} http://localhost:3000"
echo ""

# Start development servers
pnpm dev
