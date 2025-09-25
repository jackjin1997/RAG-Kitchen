export interface RankedResult {
  id: string;
  text: string;
  score: number;
  metadata: any;
  reason?: string;
  originalRank?: number;
  rerankScore?: number;
}

export interface Ranker {
  rerank(query: string, results: RankedResult[], topK?: number): Promise<RankedResult[]>;
}

export interface RerankingConfig {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  batchSize?: number;
}
