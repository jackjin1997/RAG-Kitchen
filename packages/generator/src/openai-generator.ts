import OpenAI from 'openai';
import { Generator, GeneratedAnswer, Citation, GenerationConfig } from './types';

export class OpenAIGenerator implements Generator {
  private client: OpenAI;
  private config: Required<GenerationConfig>;

  constructor(apiKey: string, config: Partial<GenerationConfig> = {}) {
    this.client = new OpenAI({ apiKey });
    this.config = {
      model: 'gpt-3.5-turbo',
      temperature: 0.1,
      maxTokens: 1000,
      systemPrompt: this.getDefaultSystemPrompt(),
      citationStyle: 'inline',
      requireCitations: true,
      confidenceThreshold: 0.7,
      ...config
    };
  }

  async generate(
    query: string,
    context: string,
    citations: Citation[]
  ): Promise<GeneratedAnswer> {
    const startTime = Date.now();
    
    const prompt = this.buildPrompt(query, context, citations);
    
    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: [
          { role: 'system', content: this.config.systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('No response from LLM');

      const latencyMs = Date.now() - startTime;
      const tokensUsed = response.usage?.total_tokens || 0;

      // Parse the response to extract answer and citations
      const parsed = this.parseResponse(content, citations);

      return {
        text: parsed.answer,
        citations: parsed.usedCitations,
        confidence: parsed.confidence,
        reasoning: parsed.reasoning,
        metadata: {
          model: this.config.model,
          tokensUsed,
          latencyMs,
          temperature: this.config.temperature,
        }
      };
    } catch (error) {
      console.error('Generation error:', error);
      throw new Error(`Failed to generate answer: ${error}`);
    }
  }

  private buildPrompt(query: string, context: string, citations: Citation[]): string {
    const citationMap = citations.map((citation, index) => 
      `[${index + 1}] ${citation.source}${citation.page ? `:${citation.page}` : ''}${citation.line ? `:${citation.line}` : ''}`
    ).join('\n');

    return `Query: "${query}"

Context with citations:
${context}

Available citation sources:
${citationMap}

Instructions:
1. Answer the query based ONLY on the provided context
2. Use inline citations like [1], [2], etc. that correspond to the source list
3. If information is insufficient, explicitly state "Based on the available information, I cannot fully answer..."
4. Include a confidence score (0-100) and brief reasoning
5. End with a "References" section listing all cited sources

Format your response as:
ANSWER: [Your answer with inline citations]
CONFIDENCE: [0-100]
REASONING: [Why this confidence level]
REFERENCES:
[1] Source description
[2] Source description
...`;
  }

  private parseResponse(content: string, availableCitations: Citation[]): {
    answer: string;
    usedCitations: Citation[];
    confidence: number;
    reasoning?: string;
  } {
    // Extract sections using regex
    const answerMatch = content.match(/ANSWER:\s*(.*?)(?=CONFIDENCE:|$)/s);
    const confidenceMatch = content.match(/CONFIDENCE:\s*(\d+)/);
    const reasoningMatch = content.match(/REASONING:\s*(.*?)(?=REFERENCES:|$)/s);
    const referencesMatch = content.match(/REFERENCES:\s*(.*?)$/s);

    const answer = answerMatch?.[1]?.trim() || content;
    const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) / 100 : 0.5;
    const reasoning = reasoningMatch?.[1]?.trim();

    // Extract used citations from the answer
    const citationRegex = /\[(\d+)\]/g;
    const usedCitationIndices = new Set<number>();
    let match;

    while ((match = citationRegex.exec(answer)) !== null) {
      const index = parseInt(match[1]) - 1; // Convert to 0-based index
      if (index >= 0 && index < availableCitations.length) {
        usedCitationIndices.add(index);
      }
    }

    const usedCitations = Array.from(usedCitationIndices)
      .map(index => availableCitations[index])
      .filter(citation => citation !== undefined);

    return {
      answer,
      usedCitations,
      confidence,
      reasoning
    };
  }

  private getDefaultSystemPrompt(): string {
    return `You are a helpful AI assistant that answers questions based on provided context. 

Key principles:
1. ONLY use information from the provided context - never add external knowledge
2. Always cite your sources using the provided citation format
3. If the context doesn't contain enough information, clearly state this limitation
4. Be precise and factual - avoid speculation or inference beyond what's explicitly stated
5. Maintain a professional, informative tone
6. Provide confidence scores based on the quality and completeness of available evidence

When uncertain or when information is incomplete, it's better to acknowledge limitations than to guess.`;
  }

  // Streaming generation for real-time responses
  async generateStream(
    query: string,
    context: string,
    citations: Citation[],
    onChunk: (chunk: string) => void
  ): Promise<GeneratedAnswer> {
    const startTime = Date.now();
    const prompt = this.buildPrompt(query, context, citations);
    
    let fullContent = '';
    
    try {
      const stream = await this.client.chat.completions.create({
        model: this.config.model,
        messages: [
          { role: 'system', content: this.config.systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || '';
        if (content) {
          fullContent += content;
          onChunk(content);
        }
      }

      const latencyMs = Date.now() - startTime;
      const parsed = this.parseResponse(fullContent, citations);

      return {
        text: parsed.answer,
        citations: parsed.usedCitations,
        confidence: parsed.confidence,
        reasoning: parsed.reasoning,
        metadata: {
          model: this.config.model,
          tokensUsed: 0, // Not available in streaming mode
          latencyMs,
          temperature: this.config.temperature,
        }
      };
    } catch (error) {
      console.error('Streaming generation error:', error);
      throw new Error(`Failed to generate streaming answer: ${error}`);
    }
  }

  // Generate with multiple attempts for better quality
  async generateWithRetries(
    query: string,
    context: string,
    citations: Citation[],
    maxRetries = 2
  ): Promise<GeneratedAnswer> {
    let bestResult: GeneratedAnswer | null = null;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.generate(query, context, citations);
        
        // Check if result meets quality threshold
        if (result.confidence >= this.config.confidenceThreshold) {
          return result;
        }
        
        // Keep track of best result so far
        if (!bestResult || result.confidence > bestResult.confidence) {
          bestResult = result;
        }
        
        // Adjust temperature for retries to get different responses
        if (attempt < maxRetries) {
          this.config.temperature = Math.min(0.3, this.config.temperature + 0.1);
        }
      } catch (error) {
        lastError = error as Error;
        console.warn(`Generation attempt ${attempt + 1} failed:`, error);
      }
    }

    if (bestResult) {
      return bestResult;
    }

    throw lastError || new Error('All generation attempts failed');
  }
}
