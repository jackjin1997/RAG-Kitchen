import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { prettyJSON } from 'hono/pretty-json';
import { z } from 'zod';
import { config } from './config';
import { createRAGPipeline } from './services/rag-service';

const app = new Hono();

// Middleware
app.use('*', cors());
app.use('*', logger());
app.use('*', prettyJSON());

// Health check
app.get('/health', async (c) => {
  try {
    const pipeline = await createRAGPipeline();
    const health = await pipeline.healthCheck();
    
    return c.json({
      status: health.status,
      timestamp: new Date().toISOString(),
      version: '0.1.0',
      details: health.details
    });
  } catch (error) {
    return c.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error)
    }, 500);
  }
});

// Ask endpoint - main RAG query
const askSchema = z.object({
  query: z.string().min(1).max(500),
  stream: z.boolean().optional().default(false),
  config: z.object({
    retrievalK: z.number().optional(),
    rerankK: z.number().optional(),
    targetTokens: z.number().optional()
  }).optional()
});

app.post('/api/ask', async (c) => {
  try {
    const body = await c.req.json();
    const { query, stream, config: userConfig } = askSchema.parse(body);
    
    const pipeline = await createRAGPipeline();
    
    if (userConfig) {
      pipeline.updateConfig(userConfig);
    }

    if (stream) {
      // Return streaming response
      return new Response(
        new ReadableStream({
          async start(controller) {
            try {
              await pipeline.askStream(
                query,
                (step) => {
                  controller.enqueue(
                    new TextEncoder().encode(`data: ${JSON.stringify({ type: 'step', data: step })}\n\n`)
                  );
                },
                (chunk) => {
                  controller.enqueue(
                    new TextEncoder().encode(`data: ${JSON.stringify({ type: 'chunk', data: chunk })}\n\n`)
                  );
                }
              );
              controller.close();
            } catch (error) {
              controller.enqueue(
                new TextEncoder().encode(`data: ${JSON.stringify({ type: 'error', data: error })}\n\n`)
              );
              controller.close();
            }
          }
        }),
        {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          },
        }
      );
    } else {
      // Regular response
      const result = await pipeline.askWithCache(query);
      
      return c.json({
        success: true,
        data: {
          answer: result.answer.text,
          citations: result.answer.citations,
          confidence: result.answer.confidence,
          metadata: {
            totalLatency: result.totalLatency,
            retrievedCount: result.retrievedCount,
            rerankedCount: result.rerankedCount,
            originalTokens: result.originalTokens,
            compressedTokens: result.compressedTokens,
            steps: result.steps
          }
        }
      });
    }
  } catch (error) {
    console.error('Ask endpoint error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }, 400);
  }
});

// Ingest endpoint - add documents
const ingestSchema = z.object({
  documents: z.array(z.object({
    id: z.string(),
    text: z.string(),
    metadata: z.object({
      source: z.string(),
      title: z.string().optional(),
      url: z.string().optional(),
      page: z.number().optional(),
      line: z.number().optional()
    })
  }))
});

app.post('/api/ingest', async (c) => {
  try {
    const body = await c.req.json();
    const { documents } = ingestSchema.parse(body);
    
    const pipeline = await createRAGPipeline();
    // Access the retriever through the pipeline (you'd need to expose it)
    // For now, create a new retriever instance
    const { createHybridRetriever } = await import('./services/rag-service');
    const retriever = await createHybridRetriever();
    
    await retriever.addDocuments(documents);
    
    return c.json({
      success: true,
      message: `Successfully ingested ${documents.length} documents`
    });
  } catch (error) {
    console.error('Ingest endpoint error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }, 400);
  }
});

// Search endpoint - test retrieval only
const searchSchema = z.object({
  query: z.string().min(1).max(500),
  k: z.number().min(1).max(100).default(10),
  type: z.enum(['dense', 'sparse', 'hybrid']).default('hybrid')
});

app.post('/api/search', async (c) => {
  try {
    const body = await c.req.json();
    const { query, k, type } = searchSchema.parse(body);
    
    const { createHybridRetriever } = await import('./services/rag-service');
    const retriever = await createHybridRetriever();
    
    const results = await retriever.retrieve(query, k);
    
    return c.json({
      success: true,
      data: {
        query,
        results: results.map(result => ({
          id: result.id,
          text: result.text.substring(0, 300) + '...',
          score: result.score,
          metadata: result.metadata,
          reason: result.reason
        }))
      }
    });
  } catch (error) {
    console.error('Search endpoint error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }, 400);
  }
});

// Evaluation endpoints
app.get('/api/eval/status', async (c) => {
  return c.json({
    success: true,
    data: {
      evaluationSets: ['demo-qa'],
      metrics: ['hit_at_k', 'mrr', 'ndcg', 'answer_f1'],
      lastRun: null
    }
  });
});

app.post('/api/eval/run', async (c) => {
  try {
    // This would run the evaluation suite
    // For now, return mock results
    return c.json({
      success: true,
      data: {
        runId: Date.now().toString(),
        status: 'running',
        message: 'Evaluation started. Check /api/eval/results/{runId} for progress.'
      }
    });
  } catch (error) {
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }, 500);
  }
});

// Configuration endpoint
app.get('/api/config', async (c) => {
  return c.json({
    success: true,
    data: {
      environment: config.NODE_ENV,
      features: {
        qdrant: !!config.QDRANT_URL,
        typesense: !!config.TYPESENSE_API_KEY,
        openai: !!config.OPENAI_API_KEY,
        reranking: true,
        compression: true
      },
      limits: {
        maxQueryLength: 500,
        maxDocuments: 1000,
        maxRetrievalK: 100
      }
    }
  });
});

// Error handling
app.onError((err, c) => {
  console.error('Unhandled error:', err);
  return c.json({
    success: false,
    error: 'Internal server error',
    details: config.NODE_ENV === 'development' ? err.message : undefined
  }, 500);
});

// 404 handler
app.notFound((c) => {
  return c.json({
    success: false,
    error: 'Not found',
    message: 'The requested endpoint does not exist'
  }, 404);
});

const port = config.PORT;
console.log(`🚀 RAG Kitchen API running on port ${port}`);
console.log(`📚 Health check: http://localhost:${port}/health`);
console.log(`🔍 API docs: http://localhost:${port}/api/config`);

export default {
  port,
  fetch: app.fetch,
};
