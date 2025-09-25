export interface Document {
  id: string;
  text: string;
  embedding?: number[];
  metadata: {
    source: string;
    page?: number;
    line?: number;
    title?: string;
    url?: string;
    [key: string]: any;
  };
}

export interface SearchResult {
  id: string;
  text: string;
  score: number;
  metadata: Document['metadata'];
  reason?: string; // Why this result was included/excluded
}

export interface Retriever {
  retrieve(query: string, k: number): Promise<SearchResult[]>;
  addDocuments(documents: Document[]): Promise<void>;
  updateDocument(document: Document): Promise<void>;
  deleteDocument(id: string): Promise<void>;
  getDocument(id: string): Promise<Document | null>;
}

export interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
  embedQuery(query: string): Promise<number[]>;
  getDimension(): number;
}

export interface HybridRetrievalConfig {
  denseWeight: number;
  sparseWeight: number;
  rrfK: number; // Reciprocal Rank Fusion parameter
  rrfC: number; // RRF constant
}
