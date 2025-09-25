export * from './types';
export { OpenAIGenerator } from './openai-generator';

// Factory function
export const createGenerator = (apiKey: string, config?: any) => {
  return new OpenAIGenerator(apiKey, config);
};
