export interface Citation {
  id: string;
  source: string;
  text: string;
  url?: string;
  page?: number;
  line?: number;
}

export interface GeneratedAnswer {
  text: string;
  citations: Citation[];
  confidence: number;
  reasoning?: string;
  metadata: {
    model: string;
    tokensUsed: number;
    latencyMs: number;
    temperature: number;
  };
}

export interface Generator {
  generate(
    query: string,
    context: string,
    citations: Citation[]
  ): Promise<GeneratedAnswer>;
}

export interface GenerationConfig {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  citationStyle?: 'inline' | 'footnote' | 'harvard';
  requireCitations?: boolean;
  confidenceThreshold?: number;
}
