import { Retriever, SearchResult } from '@rag-kitchen/retriever';
import { Ranker, RankedResult } from '@rag-kitchen/ranker';
import { Compressor, ContextChunk } from '@rag-kitchen/compressor';
import { Generator, Citation, GeneratedAnswer } from '@rag-kitchen/generator';

export interface RAGPipelineConfig {
  retrievalK: number;
  rerankK: number;
  targetTokens: number;
  enableQueryRewriting: boolean;
  enableCompression: boolean;
  enableCaching: boolean;
}

export interface PipelineStep {
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  input?: any;
  output?: any;
  error?: string;
}

export interface RAGResult {
  answer: GeneratedAnswer;
  steps: PipelineStep[];
  totalLatency: number;
  retrievedCount: number;
  rerankedCount: number;
  compressedTokens: number;
  originalTokens: number;
}

export class RAGPipeline {
  private retriever: Retriever;
  private ranker?: Ranker;
  private compressor?: Compressor;
  private generator: Generator;
  private config: RAGPipelineConfig;
  private cache: Map<string, any> = new Map();

  constructor(
    retriever: Retriever,
    generator: Generator,
    options: {
      ranker?: Ranker;
      compressor?: Compressor;
      config?: Partial<RAGPipelineConfig>;
    } = {}
  ) {
    this.retriever = retriever;
    this.generator = generator;
    this.ranker = options.ranker;
    this.compressor = options.compressor;
    this.config = {
      retrievalK: 50,
      rerankK: 6,
      targetTokens: 1200,
      enableQueryRewriting: true,
      enableCompression: true,
      enableCaching: true,
      ...options.config
    };
  }

  async ask(query: string): Promise<RAGResult> {
    const startTime = Date.now();
    const steps: PipelineStep[] = [];

    try {
      // Step 1: Query rewriting (optional)
      let queries = [query];
      if (this.config.enableQueryRewriting) {
        const step = this.startStep('query_rewriting');
        queries = await this.rewriteQuery(query);
        this.endStep(step, { originalQuery: query, rewrittenQueries: queries });
        steps.push(step);
      }

      // Step 2: Retrieval
      const retrievalStep = this.startStep('retrieval');
      const allResults: SearchResult[] = [];
      
      for (const q of queries) {
        const results = await this.retriever.retrieve(q, this.config.retrievalK);
        allResults.push(...results);
      }

      // Deduplicate results
      const uniqueResults = this.deduplicateResults(allResults);
      this.endStep(retrievalStep, { 
        queries: queries.length, 
        totalResults: allResults.length, 
        uniqueResults: uniqueResults.length 
      });
      steps.push(retrievalStep);

      // Step 3: Reranking (optional)
      let rankedResults = uniqueResults.map(r => ({ ...r, originalRank: uniqueResults.indexOf(r) + 1 }));
      if (this.ranker) {
        const rerankStep = this.startStep('reranking');
        rankedResults = await this.ranker.rerank(query, rankedResults, this.config.rerankK);
        this.endStep(rerankStep, { 
          inputCount: uniqueResults.length, 
          outputCount: rankedResults.length 
        });
        steps.push(rerankStep);
      } else {
        rankedResults = rankedResults.slice(0, this.config.rerankK);
      }

      // Step 4: Context preparation
      const contextStep = this.startStep('context_preparation');
      const contextChunks: ContextChunk[] = rankedResults.map(result => ({
        id: result.id,
        text: result.text,
        source: result.metadata.source || 'unknown',
        citations: [this.formatCitation(result)]
      }));

      let finalContext = contextChunks.map(c => c.text).join('\n\n');
      let originalTokens = this.estimateTokens(finalContext);
      let compressedTokens = originalTokens;

      this.endStep(contextStep, { 
        chunks: contextChunks.length, 
        originalTokens 
      });
      steps.push(contextStep);

      // Step 5: Compression (optional)
      if (this.compressor && this.config.enableCompression && originalTokens > this.config.targetTokens) {
        const compressionStep = this.startStep('compression');
        const compressed = await this.compressor.compress(query, contextChunks, this.config.targetTokens);
        finalContext = compressed.text;
        compressedTokens = compressed.compressedTokens;
        this.endStep(compressionStep, {
          originalTokens,
          compressedTokens,
          compressionRatio: compressed.compressionRatio
        });
        steps.push(compressionStep);
      }

      // Step 6: Citation preparation
      const citations: Citation[] = rankedResults.map(result => ({
        id: result.id,
        source: result.metadata.source || 'unknown',
        text: result.text.substring(0, 200) + '...',
        url: result.metadata.url,
        page: result.metadata.page,
        line: result.metadata.line
      }));

      // Step 7: Generation
      const generationStep = this.startStep('generation');
      const answer = await this.generator.generate(query, finalContext, citations);
      this.endStep(generationStep, { 
        tokensUsed: answer.metadata.tokensUsed,
        confidence: answer.confidence 
      });
      steps.push(generationStep);

      const totalLatency = Date.now() - startTime;

      return {
        answer,
        steps,
        totalLatency,
        retrievedCount: uniqueResults.length,
        rerankedCount: rankedResults.length,
        compressedTokens,
        originalTokens
      };

    } catch (error) {
      const errorStep: PipelineStep = {
        name: 'error',
        startTime: Date.now(),
        endTime: Date.now(),
        duration: 0,
        error: error instanceof Error ? error.message : String(error)
      };
      steps.push(errorStep);
      throw error;
    }
  }

  private async rewriteQuery(query: string): Promise<string[]> {
    // Simple query expansion - can be enhanced with LLM
    const expansions = [
      query,
      `What is ${query}?`,
      `How does ${query} work?`,
      `${query} definition explanation`
    ];

    return expansions.slice(0, 3); // Limit to 3 variations
  }

  private deduplicateResults(results: SearchResult[]): SearchResult[] {
    const seen = new Set<string>();
    const unique: SearchResult[] = [];

    for (const result of results) {
      // Use text similarity for deduplication
      const key = this.createDeduplicationKey(result.text);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(result);
      }
    }

    return unique.sort((a, b) => b.score - a.score);
  }

  private createDeduplicationKey(text: string): string {
    // Simple deduplication based on first 100 characters
    return text.substring(0, 100).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  private formatCitation(result: SearchResult): string {
    const parts = [result.metadata.source];
    if (result.metadata.page) parts.push(`page:${result.metadata.page}`);
    if (result.metadata.line) parts.push(`line:${result.metadata.line}`);
    return `[${parts.join(':')}]`;
  }

  private estimateTokens(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  private startStep(name: string): PipelineStep {
    return {
      name,
      startTime: Date.now()
    };
  }

  private endStep(step: PipelineStep, output?: any): void {
    step.endTime = Date.now();
    step.duration = step.endTime - step.startTime;
    if (output) step.output = output;
  }

  // Streaming version for real-time responses
  async askStream(
    query: string,
    onStep?: (step: PipelineStep) => void,
    onChunk?: (chunk: string) => void
  ): Promise<RAGResult> {
    // Implementation would be similar but with streaming callbacks
    // For now, just call the regular ask method
    const result = await this.ask(query);
    
    // Simulate streaming by calling onChunk with the full answer
    if (onChunk && result.answer.text) {
      const words = result.answer.text.split(' ');
      for (let i = 0; i < words.length; i++) {
        onChunk(words[i] + (i < words.length - 1 ? ' ' : ''));
        await new Promise(resolve => setTimeout(resolve, 50)); // Simulate streaming delay
      }
    }

    return result;
  }

  // Cache management
  private getCacheKey(query: string): string {
    return `query:${query.toLowerCase().trim()}`;
  }

  async askWithCache(query: string): Promise<RAGResult> {
    if (!this.config.enableCaching) {
      return this.ask(query);
    }

    const cacheKey = this.getCacheKey(query);
    const cached = this.cache.get(cacheKey);
    
    if (cached) {
      return {
        ...cached,
        steps: [...cached.steps, {
          name: 'cache_hit',
          startTime: Date.now(),
          endTime: Date.now(),
          duration: 0
        }]
      };
    }

    const result = await this.ask(query);
    
    // Cache for 1 hour (simple in-memory cache)
    setTimeout(() => this.cache.delete(cacheKey), 60 * 60 * 1000);
    this.cache.set(cacheKey, result);
    
    return result;
  }

  // Batch processing
  async askBatch(queries: string[]): Promise<RAGResult[]> {
    const results = await Promise.all(
      queries.map(query => this.ask(query))
    );
    return results;
  }

  // Configuration updates
  updateConfig(newConfig: Partial<RAGPipelineConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  getConfig(): RAGPipelineConfig {
    return { ...this.config };
  }

  // Health check
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; details: any }> {
    try {
      // Test basic retrieval
      await this.retriever.retrieve('test query', 1);
      
      return {
        status: 'healthy',
        details: {
          retriever: 'ok',
          ranker: this.ranker ? 'ok' : 'disabled',
          compressor: this.compressor ? 'ok' : 'disabled',
          generator: 'ok',
          cache: this.cache.size
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        details: {
          error: error instanceof Error ? error.message : String(error)
        }
      };
    }
  }
}
