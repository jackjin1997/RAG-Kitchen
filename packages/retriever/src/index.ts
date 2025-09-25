// Types
export * from './types';

// Embedding providers
export { OpenAIEmbeddingProvider } from './embeddings/openai';

// Dense retrievers
export { QdrantRetriever } from './dense/qdrant';

// Sparse retrievers  
export { TypesenseRetriever } from './sparse/typesense';

// Hybrid retrieval
export { HybridRetriever } from './hybrid/rrf';

// Utility functions
export const createHybridRetriever = (
  denseRetriever: any,
  sparseRetriever: any,
  config?: any
) => {
  return new HybridRetriever(denseRetriever, sparseRetriever, config);
};

export const createQdrantRetriever = async (
  url: string,
  collectionName: string,
  embeddingProvider: any,
  apiKey?: string
) => {
  const retriever = new QdrantRetriever(url, collectionName, embeddingProvider, apiKey);
  await retriever.initialize();
  return retriever;
};

export const createTypesenseRetriever = async (
  nodes: { host: string; port: number; protocol: string }[],
  apiKey: string,
  collectionName: string
) => {
  const retriever = new TypesenseRetriever(nodes, apiKey, collectionName);
  await retriever.initialize();
  return retriever;
};
