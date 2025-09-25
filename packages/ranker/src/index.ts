export * from './types';
export { LLMCrossEncoder } from './llm-cross-encoder';

// Factory function
export const createLLMRanker = (apiKey: string, config?: any) => {
  return new LLMCrossEncoder(apiKey, config);
};
