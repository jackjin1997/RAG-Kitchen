import OpenAI from 'openai';
import { EmbeddingProvider } from '../types';

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  private client: OpenAI;
  private model: string;
  private dimension: number;

  constructor(apiKey: string, model = 'text-embedding-3-large') {
    this.client = new OpenAI({ apiKey });
    this.model = model;
    this.dimension = model === 'text-embedding-3-large' ? 3072 : 1536;
  }

  async embed(texts: string[]): Promise<number[][]> {
    try {
      const response = await this.client.embeddings.create({
        model: this.model,
        input: texts,
        encoding_format: 'float',
      });

      return response.data.map(item => item.embedding);
    } catch (error) {
      console.error('OpenAI embedding error:', error);
      throw new Error(`Failed to generate embeddings: ${error}`);
    }
  }

  async embedQuery(query: string): Promise<number[]> {
    const embeddings = await this.embed([query]);
    return embeddings[0];
  }

  getDimension(): number {
    return this.dimension;
  }

  // Batch processing for large datasets
  async embedBatch(texts: string[], batchSize = 100): Promise<number[][]> {
    const results: number[][] = [];
    
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const embeddings = await this.embed(batch);
      results.push(...embeddings);
      
      // Rate limiting - OpenAI has limits
      if (i + batchSize < texts.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return results;
  }
}
