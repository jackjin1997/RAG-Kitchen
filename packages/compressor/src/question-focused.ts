import OpenAI from 'openai';
import { encoding_for_model } from 'tiktoken';
import { Compressor, CompressedContext, ContextChunk, CompressionConfig } from './types';

export class QuestionFocusedCompressor implements Compressor {
  private client: OpenAI;
  private config: Required<CompressionConfig>;
  private tokenizer: any;

  constructor(apiKey: string, config: Partial<CompressionConfig> = {}) {
    this.client = new OpenAI({ apiKey });
    this.config = {
      model: 'gpt-3.5-turbo',
      maxTokens: 4000,
      preserveCitations: true,
      compressionStrategy: 'hybrid',
      ...config
    };
    this.tokenizer = encoding_for_model('gpt-3.5-turbo');
  }

  async compress(
    query: string,
    contexts: ContextChunk[],
    targetTokens: number
  ): Promise<CompressedContext> {
    // Calculate current token count
    const currentText = contexts.map(c => c.text).join('\n\n');
    const currentTokens = this.countTokens(currentText);

    if (currentTokens <= targetTokens) {
      return {
        text: currentText,
        originalTokens: currentTokens,
        compressedTokens: currentTokens,
        compressionRatio: 1.0,
        preservedCitations: this.extractCitations(contexts),
        removedSections: []
      };
    }

    // Apply compression strategy
    switch (this.config.compressionStrategy) {
      case 'extractive':
        return await this.extractiveCompression(query, contexts, targetTokens);
      case 'abstractive':
        return await this.abstractiveCompression(query, contexts, targetTokens);
      case 'hybrid':
      default:
        return await this.hybridCompression(query, contexts, targetTokens);
    }
  }

  private async extractiveCompression(
    query: string,
    contexts: ContextChunk[],
    targetTokens: number
  ): Promise<CompressedContext> {
    // Score sentences by relevance to query
    const scoredSentences = await this.scoreSentencesByRelevance(query, contexts);
    
    // Select top sentences until we reach target tokens
    const selectedSentences: Array<{
      text: string;
      source: string;
      citations: string[];
      score: number;
    }> = [];
    
    let currentTokens = 0;
    
    for (const sentence of scoredSentences) {
      const sentenceTokens = this.countTokens(sentence.text);
      if (currentTokens + sentenceTokens <= targetTokens) {
        selectedSentences.push(sentence);
        currentTokens += sentenceTokens;
      } else {
        break;
      }
    }

    const compressedText = selectedSentences
      .map(s => s.text)
      .join(' ');
    
    const preservedCitations = selectedSentences
      .flatMap(s => s.citations)
      .filter((citation, index, arr) => arr.indexOf(citation) === index);

    const removedSections = contexts
      .map(c => c.text)
      .filter(text => !selectedSentences.some(s => text.includes(s.text)));

    return {
      text: compressedText,
      originalTokens: this.countTokens(contexts.map(c => c.text).join('\n\n')),
      compressedTokens: currentTokens,
      compressionRatio: currentTokens / this.countTokens(contexts.map(c => c.text).join('\n\n')),
      preservedCitations,
      removedSections: removedSections.slice(0, 3) // Limit for brevity
    };
  }

  private async abstractiveCompression(
    query: string,
    contexts: ContextChunk[],
    targetTokens: number
  ): Promise<CompressedContext> {
    const originalText = contexts.map(c => c.text).join('\n\n');
    const originalTokens = this.countTokens(originalText);
    
    const prompt = this.buildCompressionPrompt(query, contexts, targetTokens);

    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: Math.min(targetTokens + 200, this.config.maxTokens),
      });

      const compressedText = response.choices[0]?.message?.content || originalText;
      const compressedTokens = this.countTokens(compressedText);
      
      return {
        text: compressedText,
        originalTokens,
        compressedTokens,
        compressionRatio: compressedTokens / originalTokens,
        preservedCitations: this.extractCitationsFromText(compressedText),
        removedSections: ['Abstractive compression - sections merged and summarized']
      };
    } catch (error) {
      console.error('Abstractive compression failed:', error);
      // Fallback to extractive
      return await this.extractiveCompression(query, contexts, targetTokens);
    }
  }

  private async hybridCompression(
    query: string,
    contexts: ContextChunk[],
    targetTokens: number
  ): Promise<CompressedContext> {
    // First pass: extractive compression to 1.5x target
    const intermediateTarget = Math.floor(targetTokens * 1.5);
    const extractiveResult = await this.extractiveCompression(query, contexts, intermediateTarget);
    
    // If already within target, return extractive result
    if (extractiveResult.compressedTokens <= targetTokens) {
      return extractiveResult;
    }

    // Second pass: abstractive compression on extracted content
    const tempContexts: ContextChunk[] = [{
      id: 'extracted',
      text: extractiveResult.text,
      source: 'extracted',
      citations: extractiveResult.preservedCitations
    }];

    const abstractiveResult = await this.abstractiveCompression(query, tempContexts, targetTokens);
    
    return {
      ...abstractiveResult,
      originalTokens: extractiveResult.originalTokens,
      removedSections: [...extractiveResult.removedSections, 'Then abstractively compressed']
    };
  }

  private async scoreSentencesByRelevance(
    query: string,
    contexts: ContextChunk[]
  ): Promise<Array<{
    text: string;
    source: string;
    citations: string[];
    score: number;
  }>> {
    const sentences: Array<{
      text: string;
      source: string;
      citations: string[];
    }> = [];

    // Split contexts into sentences
    contexts.forEach(context => {
      const contextSentences = this.splitIntoSentences(context.text);
      contextSentences.forEach(sentence => {
        sentences.push({
          text: sentence,
          source: context.source,
          citations: context.citations
        });
      });
    });

    // Score sentences (simplified scoring for demo)
    const scoredSentences = sentences.map(sentence => ({
      ...sentence,
      score: this.calculateRelevanceScore(query, sentence.text)
    }));

    return scoredSentences.sort((a, b) => b.score - a.score);
  }

  private splitIntoSentences(text: string): string[] {
    // Simple sentence splitting - can be improved with NLP libraries
    return text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 20); // Filter out very short fragments
  }

  private calculateRelevanceScore(query: string, sentence: string): number {
    // Simple keyword-based scoring - can be improved with semantic similarity
    const queryWords = query.toLowerCase().split(/\s+/);
    const sentenceWords = sentence.toLowerCase().split(/\s+/);
    
    let score = 0;
    queryWords.forEach(word => {
      if (sentenceWords.includes(word)) {
        score += 1;
      }
      // Partial matches
      sentenceWords.forEach(sentWord => {
        if (sentWord.includes(word) || word.includes(sentWord)) {
          score += 0.5;
        }
      });
    });

    return score / queryWords.length; // Normalize by query length
  }

  private buildCompressionPrompt(
    query: string,
    contexts: ContextChunk[],
    targetTokens: number
  ): string {
    const contextText = contexts.map((context, index) => 
      `[${context.source}]\n${context.text}`
    ).join('\n\n');

    return `You are an expert text compressor. Your task is to compress the following context while preserving all information relevant to answering the query.

Query: "${query}"

Context to compress:
${contextText}

Instructions:
1. Keep ONLY information directly relevant to answering the query
2. Remove redundant, background, or tangential information
3. Preserve all citations in the format [source:page:line]
4. Maintain factual accuracy - do not add new information
5. Target approximately ${targetTokens} tokens
6. Keep the most important facts, numbers, dates, and definitions

Compressed context:`;
  }

  private countTokens(text: string): number {
    try {
      return this.tokenizer.encode(text).length;
    } catch (error) {
      // Fallback: rough estimation
      return Math.ceil(text.length / 4);
    }
  }

  private extractCitations(contexts: ContextChunk[]): string[] {
    return contexts
      .flatMap(c => c.citations)
      .filter((citation, index, arr) => arr.indexOf(citation) === index);
  }

  private extractCitationsFromText(text: string): string[] {
    const citationRegex = /\[([^\]]+)\]/g;
    const citations: string[] = [];
    let match;
    
    while ((match = citationRegex.exec(text)) !== null) {
      citations.push(match[1]);
    }
    
    return citations.filter((citation, index, arr) => arr.indexOf(citation) === index);
  }

  // Map-Reduce compression for very large contexts
  async compressMapReduce(
    query: string,
    contexts: ContextChunk[],
    targetTokens: number
  ): Promise<CompressedContext> {
    if (contexts.length <= 3) {
      return await this.compress(query, contexts, targetTokens);
    }

    // Map phase: compress chunks in parallel
    const chunkSize = Math.ceil(contexts.length / 3);
    const chunks: ContextChunk[][] = [];
    
    for (let i = 0; i < contexts.length; i += chunkSize) {
      chunks.push(contexts.slice(i, i + chunkSize));
    }

    const chunkTargetTokens = Math.floor(targetTokens / chunks.length);
    const compressedChunks = await Promise.all(
      chunks.map(chunk => this.compress(query, chunk, chunkTargetTokens))
    );

    // Reduce phase: combine compressed chunks
    const combinedContexts: ContextChunk[] = compressedChunks.map((compressed, index) => ({
      id: `compressed_${index}`,
      text: compressed.text,
      source: `compressed_chunk_${index}`,
      citations: compressed.preservedCitations
    }));

    return await this.compress(query, combinedContexts, targetTokens);
  }
}
