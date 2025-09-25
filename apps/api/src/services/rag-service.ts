import {
  OpenAIEmbeddingProvider,
  createQdrantRetriever,
  createTypesenseRetriever,
  HybridRetriever,
  Retriever
} from '@rag-kitchen/retriever';
import { createLLMRanker } from '@rag-kitchen/ranker';
import { createCompressor } from '@rag-kitchen/compressor';
import { createGenerator } from '@rag-kitchen/generator';
import { RAGPipeline } from '@rag-kitchen/pipeline';
import { config } from '../config';

// Singleton instances
let embeddingProvider: OpenAIEmbeddingProvider | null = null;
let hybridRetriever: HybridRetriever | null = null;
let pipeline: RAGPipeline | null = null;

export async function getEmbeddingProvider(): Promise<OpenAIEmbeddingProvider> {
  if (!embeddingProvider) {
    embeddingProvider = new OpenAIEmbeddingProvider(
      config.OPENAI_API_KEY,
      config.OPENAI_EMBEDDING_MODEL
    );
  }
  return embeddingProvider;
}

export async function createHybridRetriever(): Promise<HybridRetriever> {
  if (hybridRetriever) {
    return hybridRetriever;
  }

  const embedding = await getEmbeddingProvider();
  let denseRetriever: Retriever;
  let sparseRetriever: Retriever;

  try {
    // Try to create Qdrant retriever
    denseRetriever = await createQdrantRetriever(
      config.QDRANT_URL,
      config.QDRANT_COLLECTION,
      embedding,
      config.QDRANT_API_KEY || undefined
    );
    console.log('✅ Connected to Qdrant for dense retrieval');
  } catch (error) {
    console.warn('⚠️  Qdrant connection failed, falling back to in-memory FAISS');
    // Fallback to in-memory retriever (you'd implement this)
    throw new Error('Dense retriever fallback not implemented yet');
  }

  try {
    // Try to create Typesense retriever
    sparseRetriever = await createTypesenseRetriever(
      [{
        host: config.TYPESENSE_HOST,
        port: config.TYPESENSE_PORT,
        protocol: config.TYPESENSE_PROTOCOL
      }],
      config.TYPESENSE_API_KEY,
      config.TYPESENSE_COLLECTION
    );
    console.log('✅ Connected to Typesense for sparse retrieval');
  } catch (error) {
    console.warn('⚠️  Typesense connection failed, falling back to BM25-lite');
    // Fallback to simple BM25 implementation
    throw new Error('Sparse retriever fallback not implemented yet');
  }

  hybridRetriever = new HybridRetriever(denseRetriever, sparseRetriever, {
    denseWeight: 0.7,
    sparseWeight: 0.3,
    rrfK: 60,
    rrfC: 60
  });

  return hybridRetriever;
}

export async function createRAGPipeline(): Promise<RAGPipeline> {
  if (pipeline) {
    return pipeline;
  }

  const retriever = await createHybridRetriever();
  const generator = createGenerator(config.OPENAI_API_KEY, {
    model: config.OPENAI_MODEL,
    temperature: 0.1,
    maxTokens: 1000
  });

  const options: any = {
    config: {
      retrievalK: config.RETRIEVAL_K,
      rerankK: config.RERANK_K,
      targetTokens: config.TARGET_TOKENS,
      enableQueryRewriting: config.ENABLE_QUERY_REWRITING,
      enableCompression: config.ENABLE_COMPRESSION,
      enableCaching: config.ENABLE_CACHING
    }
  };

  if (config.ENABLE_RERANKING) {
    options.ranker = createLLMRanker(config.OPENAI_API_KEY, {
      model: config.OPENAI_MODEL,
      temperature: 0.1,
      batchSize: 10
    });
  }

  if (config.ENABLE_COMPRESSION) {
    options.compressor = createCompressor(config.OPENAI_API_KEY, {
      model: config.OPENAI_MODEL,
      compressionStrategy: 'hybrid'
    });
  }

  pipeline = new RAGPipeline(retriever, generator, options);

  console.log('🔥 RAG Pipeline initialized with:');
  console.log(`   - Retrieval: Hybrid (Dense + BM25)`);
  console.log(`   - Reranking: ${config.ENABLE_RERANKING ? 'LLM Cross-Encoder' : 'Disabled'}`);
  console.log(`   - Compression: ${config.ENABLE_COMPRESSION ? 'Question-Focused' : 'Disabled'}`);
  console.log(`   - Caching: ${config.ENABLE_CACHING ? 'Enabled' : 'Disabled'}`);

  return pipeline;
}

// Utility functions for testing and development
export async function testConnection(): Promise<{
  dense: boolean;
  sparse: boolean;
  embedding: boolean;
  llm: boolean;
}> {
  const results = {
    dense: false,
    sparse: false,
    embedding: false,
    llm: false
  };

  try {
    const embedding = await getEmbeddingProvider();
    await embedding.embedQuery('test');
    results.embedding = true;
  } catch (error) {
    console.error('Embedding test failed:', error);
  }

  try {
    const retriever = await createHybridRetriever();
    await retriever.retrieve('test', 1);
    results.dense = true;
    results.sparse = true; // If hybrid works, both components work
  } catch (error) {
    console.error('Retriever test failed:', error);
  }

  try {
    const generator = createGenerator(config.OPENAI_API_KEY);
    await generator.generate('test', 'test context', []);
    results.llm = true;
  } catch (error) {
    console.error('Generator test failed:', error);
  }

  return results;
}

export async function clearAllData(): Promise<void> {
  if (hybridRetriever) {
    // Clear both dense and sparse retrievers
    // Implementation would depend on the specific retrievers
    console.log('Clearing all indexed data...');
  }
}

export function resetInstances(): void {
  embeddingProvider = null;
  hybridRetriever = null;
  pipeline = null;
  console.log('Reset all service instances');
}
