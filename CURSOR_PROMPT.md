# Cursor Execution Prompt for RAG Kitchen

Copy and paste this prompt to Cursor to have it help you complete the RAG Kitchen implementation:

---

You are a senior full-stack engineer helping to complete the RAG Kitchen project - a production-ready RAG baseline system.

## Project Overview

RAG Kitchen is a TypeScript monorepo implementing a complete RAG (Retrieval-Augmented Generation) pipeline with:

- **Hybrid Retrieval**: Dense (Qdrant/FAISS) + Sparse (Typesense/BM25) with RRF fusion
- **LLM Reranking**: Cross-encoder reranking using OpenAI models
- **Context Compression**: Question-focused compression to optimize token usage
- **Citation-Aware Generation**: Answers with traceable source references
- **Built-in Evaluation**: Comprehensive metrics (Hit@k, nDCG, Answer F1, etc.)
- **Web Interface**: Interactive search with retrieval pipeline inspection
- **Docker Setup**: One-click infrastructure with Qdrant + Typesense

## Current Status

The project structure is complete with:
- ✅ Monorepo setup (pnpm + Turbo)
- ✅ Core packages (retriever, ranker, compressor, generator, pipeline, evals)
- ✅ API server (Hono) with endpoints
- ✅ Web interface (Next.js + Tailwind)
- ✅ Docker Compose configuration
- ✅ Demo data and evaluation datasets
- ✅ Setup scripts and documentation

## Immediate Tasks Needed

### 1. Fix Import Issues and Dependencies
- Ensure all package imports work correctly
- Fix any TypeScript compilation errors
- Verify all dependencies are properly installed
- Test the build process: `pnpm build`

### 2. Implement Missing Fallbacks
In `apps/api/src/services/rag-service.ts`, implement:
```typescript
// FAISS fallback when Qdrant is unavailable
class FAISSRetriever implements Retriever {
  // In-memory vector storage with FAISS
}

// Simple BM25 fallback when Typesense is unavailable  
class SimpleBM25Retriever implements Retriever {
  // Basic TF-IDF implementation
}
```

### 3. Complete API Integration
- Fix the retriever exposure in pipeline for ingest endpoint
- Add proper error handling for missing API keys
- Implement health checks for all components
- Test all API endpoints work correctly

### 4. Add Missing Components
Create these files if they don't exist:
- `apps/web/src/app/globals.css` (if missing)
- `packages/*/src/index.ts` export files
- Any missing TypeScript configuration files

### 5. Demo Data Ingestion Script
Create `apps/api/src/scripts/ingest-demo-data.ts`:
```typescript
// Script to parse demo markdown files and ingest into retrievers
// Should chunk documents appropriately and generate embeddings
```

### 6. Evaluation Runner
Create `packages/evals/src/scripts/run-baseline-eval.ts`:
```typescript
// Script to run evaluation on demo dataset
// Compare different retrieval strategies
// Output results to CSV/JSON
```

### 7. Fix Web UI Issues
- Ensure all imports resolve correctly
- Fix any Next.js configuration issues
- Test the search interface works end-to-end
- Verify the evaluation and upload interfaces

## Key Implementation Guidelines

### Error Handling
- Graceful degradation when services are unavailable
- Clear error messages for missing configuration
- Proper logging throughout the pipeline

### Performance
- Implement caching where appropriate
- Use parallel processing for retrieval
- Optimize for production deployment

### Code Quality
- Maintain TypeScript strict mode
- Add proper JSDoc comments
- Follow the existing code patterns
- Keep functions focused and testable

## Testing Priority
1. `pnpm install` - should work without errors
2. `pnpm build` - all packages should compile
3. `./scripts/setup.sh` - setup script should run successfully
4. `pnpm dev` - development servers should start
5. Basic API health check should return 200
6. Web interface should load without console errors

## Configuration Notes
- OpenAI API key is required for embeddings and generation
- Qdrant runs on port 6333, Typesense on 8108
- API server on 8787, web interface on 3000
- All configuration is in `.env` file (copy from `env.example`)

## Expected Behavior After Completion
1. User can run `./scripts/setup.sh` to set up everything
2. User can run `pnpm dev` to start development
3. User can upload documents via web interface
4. User can ask questions and get answers with citations
5. User can view retrieval pipeline details
6. User can run evaluations and see metrics

Focus on getting the basic pipeline working end-to-end first, then optimize and add advanced features. The goal is a working demo that showcases all the RAG components in action.

If you encounter any missing files or unclear requirements, implement them following the established patterns and TypeScript best practices.
