import OpenAI from 'openai';
import { Ranker, RankedResult, RerankingConfig } from './types';

export class LLMCrossEncoder implements Ranker {
  private client: OpenAI;
  private config: Required<RerankingConfig>;

  constructor(apiKey: string, config: Partial<RerankingConfig> = {}) {
    this.client = new OpenAI({ apiKey });
    this.config = {
      model: 'gpt-3.5-turbo',
      maxTokens: 4000,
      temperature: 0.1,
      batchSize: 10,
      ...config
    };
  }

  async rerank(query: string, results: RankedResult[], topK = 6): Promise<RankedResult[]> {
    if (results.length <= topK) return results;

    // Process in batches to avoid token limits
    const batches = this.createBatches(results, this.config.batchSize);
    const rerankPromises = batches.map(batch => this.rerankBatch(query, batch));
    
    const rerankBatchResults = await Promise.all(rerankPromises);
    const allReranked = rerankBatchResults.flat();

    // Sort by rerank score and return top K
    return allReranked
      .sort((a, b) => (b.rerankScore || 0) - (a.rerankScore || 0))
      .slice(0, topK);
  }

  private async rerankBatch(query: string, batch: RankedResult[]): Promise<RankedResult[]> {
    const prompt = this.buildRerankingPrompt(query, batch);

    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: this.config.temperature,
        max_tokens: 2000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('No response from LLM');

      return this.parseRerankingResponse(content, batch);
    } catch (error) {
      console.error('LLM reranking error:', error);
      // Fallback: return original order with original scores
      return batch.map((result, index) => ({
        ...result,
        rerankScore: result.score,
        reason: `LLM rerank failed, kept original rank ${index + 1}`
      }));
    }
  }

  private buildRerankingPrompt(query: string, results: RankedResult[]): string {
    const documentsText = results.map((result, index) => 
      `Document ${index + 1}:\n${result.text.substring(0, 500)}...\n`
    ).join('\n');

    return `You are a relevance judge. Given a query and a list of documents, score each document's relevance to the query on a scale of 0-100.

Query: "${query}"

Documents:
${documentsText}

Instructions:
1. Consider semantic relevance, factual accuracy, and completeness
2. Higher scores for documents that directly answer the query
3. Lower scores for tangentially related or off-topic documents
4. Output ONLY a JSON array with scores in order: [score1, score2, ...]

Example output: [85, 72, 91, 45, 88]

Scores:`;
  }

  private parseRerankingResponse(content: string, batch: RankedResult[]): RankedResult[] {
    try {
      // Extract JSON array from response
      const jsonMatch = content.match(/\[[\d,\s]+\]/);
      if (!jsonMatch) throw new Error('No JSON array found in response');

      const scores = JSON.parse(jsonMatch[0]) as number[];
      
      if (scores.length !== batch.length) {
        throw new Error(`Score count mismatch: expected ${batch.length}, got ${scores.length}`);
      }

      return batch.map((result, index) => ({
        ...result,
        rerankScore: scores[index] / 100, // Normalize to 0-1
        originalRank: index + 1,
        reason: `LLM rerank score: ${scores[index]}/100 (was rank ${index + 1})`
      }));
    } catch (error) {
      console.error('Failed to parse reranking response:', error);
      // Fallback: return with original scores
      return batch.map((result, index) => ({
        ...result,
        rerankScore: result.score,
        reason: `Parse error, kept original score ${result.score.toFixed(3)}`
      }));
    }
  }

  private createBatches<T>(items: T[], batchSize: number): T[][] {
    const batches: T[][] = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  // Alternative: pairwise comparison approach
  async rerankPairwise(query: string, results: RankedResult[], topK = 6): Promise<RankedResult[]> {
    if (results.length <= topK) return results;

    // Tournament-style pairwise comparisons
    let candidates = [...results];
    
    while (candidates.length > topK) {
      const pairs = this.createPairs(candidates);
      const winners = await Promise.all(
        pairs.map(pair => this.comparePair(query, pair))
      );
      
      // Keep winners and some losers to avoid over-filtering
      const keepCount = Math.max(topK, Math.ceil(candidates.length * 0.7));
      candidates = winners.flat().slice(0, keepCount);
    }

    return candidates.slice(0, topK);
  }

  private createPairs(items: RankedResult[]): [RankedResult, RankedResult][] {
    const pairs: [RankedResult, RankedResult][] = [];
    for (let i = 0; i < items.length - 1; i += 2) {
      if (i + 1 < items.length) {
        pairs.push([items[i], items[i + 1]]);
      }
    }
    return pairs;
  }

  private async comparePair(
    query: string, 
    pair: [RankedResult, RankedResult]
  ): Promise<RankedResult[]> {
    const prompt = `Given the query: "${query}"

Document A: ${pair[0].text.substring(0, 300)}...

Document B: ${pair[1].text.substring(0, 300)}...

Which document is more relevant to the query? Reply with just "A" or "B".`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: 10,
      });

      const choice = response.choices[0]?.message?.content?.trim().toUpperCase();
      
      if (choice === 'A') {
        return [pair[0], pair[1]]; // A wins, B second
      } else if (choice === 'B') {
        return [pair[1], pair[0]]; // B wins, A second
      } else {
        return pair; // Tie, keep original order
      }
    } catch (error) {
      console.error('Pairwise comparison error:', error);
      return pair; // Fallback: keep original order
    }
  }
}
