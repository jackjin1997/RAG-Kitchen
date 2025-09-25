import { config as dotenvConfig } from 'dotenv';

// Load environment variables
dotenvConfig();

export const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '8787'),
  
  // OpenAI
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
  OPENAI_EMBEDDING_MODEL: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-large',
  
  // Qdrant
  QDRANT_URL: process.env.QDRANT_URL || 'http://localhost:6333',
  QDRANT_API_KEY: process.env.QDRANT_API_KEY || '',
  QDRANT_COLLECTION: process.env.QDRANT_COLLECTION || 'rag-kitchen',
  
  // Typesense
  TYPESENSE_HOST: process.env.TYPESENSE_HOST || 'localhost',
  TYPESENSE_PORT: parseInt(process.env.TYPESENSE_PORT || '8108'),
  TYPESENSE_PROTOCOL: process.env.TYPESENSE_PROTOCOL || 'http',
  TYPESENSE_API_KEY: process.env.TYPESENSE_API_KEY || 'xyz',
  TYPESENSE_COLLECTION: process.env.TYPESENSE_COLLECTION || 'rag-kitchen',
  
  // Pipeline configuration
  RETRIEVAL_K: parseInt(process.env.RETRIEVAL_K || '50'),
  RERANK_K: parseInt(process.env.RERANK_K || '6'),
  TARGET_TOKENS: parseInt(process.env.TARGET_TOKENS || '1200'),
  
  // Features
  ENABLE_RERANKING: process.env.ENABLE_RERANKING !== 'false',
  ENABLE_COMPRESSION: process.env.ENABLE_COMPRESSION !== 'false',
  ENABLE_CACHING: process.env.ENABLE_CACHING !== 'false',
  ENABLE_QUERY_REWRITING: process.env.ENABLE_QUERY_REWRITING !== 'false',
} as const;

// Validation
export function validateConfig() {
  const errors: string[] = [];
  
  if (!config.OPENAI_API_KEY) {
    errors.push('OPENAI_API_KEY is required');
  }
  
  if (config.ENABLE_RERANKING && !config.OPENAI_API_KEY) {
    errors.push('OPENAI_API_KEY is required when reranking is enabled');
  }
  
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }
}

// Initialize config validation
if (config.NODE_ENV !== 'test') {
  validateConfig();
}
