export * from './types';
export { QuestionFocusedCompressor } from './question-focused';

// Factory function
export const createCompressor = (apiKey: string, config?: any) => {
  return new QuestionFocusedCompressor(apiKey, config);
};
