import { SearchResult, Retriever, HybridRetrievalConfig } from '../types';

export class HybridRetriever implements Retriever {
  private denseRetriever: Retriever;
  private sparseRetriever: Retriever;
  private config: HybridRetrievalConfig;

  constructor(
    denseRetriever: Retriever,
    sparseRetriever: Retriever,
    config: Partial<HybridRetrievalConfig> = {}
  ) {
    this.denseRetriever = denseRetriever;
    this.sparseRetriever = sparseRetriever;
    this.config = {
      denseWeight: 0.7,
      sparseWeight: 0.3,
      rrfK: 60,
      rrfC: 60,
      ...config
    };
  }

  async retrieve(query: string, k: number): Promise<SearchResult[]> {
    // Retrieve more results from each retriever to ensure good fusion
    const retrievalK = Math.max(k * 2, 50);

    // Parallel retrieval from both retrievers
    const [denseResults, sparseResults] = await Promise.all([
      this.denseRetriever.retrieve(query, retrievalK),
      this.sparseRetriever.retrieve(query, retrievalK)
    ]);

    // Apply Reciprocal Rank Fusion (RRF)
    const fusedResults = this.reciprocalRankFusion(
      denseResults,
      sparseResults,
      k
    );

    return fusedResults;
  }

  private reciprocalRankFusion(
    denseResults: SearchResult[],
    sparseResults: SearchResult[],
    k: number
  ): SearchResult[] {
    const { rrfK, rrfC } = this.config;
    const scoreMap = new Map<string, {
      result: SearchResult;
      rrfScore: number;
      denseRank?: number;
      sparseRank?: number;
      denseScore?: number;
      sparseScore?: number;
    }>();

    // Process dense results
    denseResults.forEach((result, index) => {
      const rrfScore = 1 / (rrfC + index + 1);
      scoreMap.set(result.id, {
        result: {
          ...result,
          reason: `Dense rank: ${index + 1}, RRF contribution: ${rrfScore.toFixed(4)}`
        },
        rrfScore,
        denseRank: index + 1,
        denseScore: result.score,
      });
    });

    // Process sparse results and combine scores
    sparseResults.forEach((result, index) => {
      const rrfScore = 1 / (rrfC + index + 1);
      const existing = scoreMap.get(result.id);
      
      if (existing) {
        // Document found in both retrievers - combine RRF scores
        existing.rrfScore += rrfScore;
        existing.sparseRank = index + 1;
        existing.sparseScore = result.score;
        existing.result.reason = `Hybrid: Dense rank ${existing.denseRank} + Sparse rank ${index + 1}, Combined RRF: ${existing.rrfScore.toFixed(4)}`;
      } else {
        // Document only found in sparse retriever
        scoreMap.set(result.id, {
          result: {
            ...result,
            reason: `Sparse only: rank ${index + 1}, RRF score: ${rrfScore.toFixed(4)}`
          },
          rrfScore,
          sparseRank: index + 1,
          sparseScore: result.score,
        });
      }
    });

    // Sort by combined RRF score and return top k
    const sortedResults = Array.from(scoreMap.values())
      .sort((a, b) => b.rrfScore - a.rrfScore)
      .slice(0, k)
      .map(item => ({
        ...item.result,
        score: item.rrfScore, // Use RRF score as the final score
      }));

    return sortedResults;
  }

  // Alternative fusion method: weighted combination
  async retrieveWeighted(query: string, k: number): Promise<SearchResult[]> {
    const retrievalK = Math.max(k * 2, 50);

    const [denseResults, sparseResults] = await Promise.all([
      this.denseRetriever.retrieve(query, retrievalK),
      this.sparseRetriever.retrieve(query, retrievalK)
    ]);

    return this.weightedCombination(denseResults, sparseResults, k);
  }

  private weightedCombination(
    denseResults: SearchResult[],
    sparseResults: SearchResult[],
    k: number
  ): SearchResult[] {
    const { denseWeight, sparseWeight } = this.config;
    const scoreMap = new Map<string, SearchResult>();

    // Normalize scores to 0-1 range for fair combination
    const maxDenseScore = Math.max(...denseResults.map(r => r.score), 1);
    const maxSparseScore = Math.max(...sparseResults.map(r => r.score), 1);

    // Process dense results
    denseResults.forEach(result => {
      const normalizedScore = result.score / maxDenseScore;
      scoreMap.set(result.id, {
        ...result,
        score: normalizedScore * denseWeight,
        reason: `Dense weighted: ${(normalizedScore * denseWeight).toFixed(3)}`
      });
    });

    // Process sparse results and combine
    sparseResults.forEach(result => {
      const normalizedScore = result.score / maxSparseScore;
      const existing = scoreMap.get(result.id);
      
      if (existing) {
        // Combine scores
        const combinedScore = existing.score + (normalizedScore * sparseWeight);
        existing.score = combinedScore;
        existing.reason = `Hybrid weighted: Dense ${(existing.score - normalizedScore * sparseWeight).toFixed(3)} + Sparse ${(normalizedScore * sparseWeight).toFixed(3)} = ${combinedScore.toFixed(3)}`;
      } else {
        scoreMap.set(result.id, {
          ...result,
          score: normalizedScore * sparseWeight,
          reason: `Sparse weighted: ${(normalizedScore * sparseWeight).toFixed(3)}`
        });
      }
    });

    // Sort by combined score and return top k
    return Array.from(scoreMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }

  // Delegate methods to dense retriever (assuming it's the primary store)
  async addDocuments(documents: any[]): Promise<void> {
    await Promise.all([
      this.denseRetriever.addDocuments(documents),
      this.sparseRetriever.addDocuments(documents)
    ]);
  }

  async updateDocument(document: any): Promise<void> {
    await Promise.all([
      this.denseRetriever.updateDocument(document),
      this.sparseRetriever.updateDocument(document)
    ]);
  }

  async deleteDocument(id: string): Promise<void> {
    await Promise.all([
      this.denseRetriever.deleteDocument(id),
      this.sparseRetriever.deleteDocument(id)
    ]);
  }

  async getDocument(id: string): Promise<any> {
    // Try dense retriever first, fallback to sparse
    const doc = await this.denseRetriever.getDocument(id);
    return doc || await this.sparseRetriever.getDocument(id);
  }
}
