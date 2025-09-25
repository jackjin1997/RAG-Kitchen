export interface CompressedContext {
  text: string;
  originalTokens: number;
  compressedTokens: number;
  compressionRatio: number;
  preservedCitations: string[];
  removedSections: string[];
}

export interface ContextChunk {
  id: string;
  text: string;
  source: string;
  citations: string[];
  importance?: number;
}

export interface Compressor {
  compress(
    query: string,
    contexts: ContextChunk[],
    targetTokens: number
  ): Promise<CompressedContext>;
}

export interface CompressionConfig {
  model?: string;
  maxTokens?: number;
  preserveCitations?: boolean;
  compressionStrategy?: 'extractive' | 'abstractive' | 'hybrid';
}
