export interface EvalResult {
  queryId: string;
  query: string;
  retrievedDocs: string[];
  relevantDocs: string[];
  answer?: string;
  latency: number;
  metadata?: any;
}

export interface MetricResult {
  name: string;
  value: number;
  details?: any;
}

export class RetrievalMetrics {
  static hitAtK(results: EvalResult[], k: number = 5): number {
    let hits = 0;
    
    for (const result of results) {
      const topK = result.retrievedDocs.slice(0, k);
      const hasRelevant = topK.some(doc => result.relevantDocs.includes(doc));
      if (hasRelevant) hits++;
    }
    
    return hits / results.length;
  }

  static meanReciprocalRank(results: EvalResult[]): number {
    let totalRR = 0;
    
    for (const result of results) {
      let reciprocalRank = 0;
      
      for (let i = 0; i < result.retrievedDocs.length; i++) {
        if (result.relevantDocs.includes(result.retrievedDocs[i])) {
          reciprocalRank = 1 / (i + 1);
          break;
        }
      }
      
      totalRR += reciprocalRank;
    }
    
    return totalRR / results.length;
  }

  static nDCGAtK(results: EvalResult[], k: number = 10, relevanceScores?: Map<string, Map<string, number>>): number {
    let totalNDCG = 0;
    
    for (const result of results) {
      const dcg = this.calculateDCG(result, k, relevanceScores);
      const idcg = this.calculateIDCG(result, k, relevanceScores);
      
      const ndcg = idcg > 0 ? dcg / idcg : 0;
      totalNDCG += ndcg;
    }
    
    return totalNDCG / results.length;
  }

  private static calculateDCG(result: EvalResult, k: number, relevanceScores?: Map<string, Map<string, number>>): number {
    let dcg = 0;
    const topK = result.retrievedDocs.slice(0, k);
    
    for (let i = 0; i < topK.length; i++) {
      const doc = topK[i];
      let relevance = 0;
      
      if (relevanceScores && relevanceScores.has(result.queryId)) {
        relevance = relevanceScores.get(result.queryId)?.get(doc) || 0;
      } else {
        // Binary relevance: 1 if relevant, 0 if not
        relevance = result.relevantDocs.includes(doc) ? 1 : 0;
      }
      
      dcg += relevance / Math.log2(i + 2);
    }
    
    return dcg;
  }

  private static calculateIDCG(result: EvalResult, k: number, relevanceScores?: Map<string, Map<string, number>>): number {
    let relevanceValues: number[] = [];
    
    if (relevanceScores && relevanceScores.has(result.queryId)) {
      const queryRelevance = relevanceScores.get(result.queryId)!;
      relevanceValues = Array.from(queryRelevance.values());
    } else {
      // Binary relevance
      relevanceValues = result.relevantDocs.map(() => 1);
    }
    
    // Sort in descending order and take top k
    relevanceValues.sort((a, b) => b - a);
    relevanceValues = relevanceValues.slice(0, k);
    
    let idcg = 0;
    for (let i = 0; i < relevanceValues.length; i++) {
      idcg += relevanceValues[i] / Math.log2(i + 2);
    }
    
    return idcg;
  }

  static precision(results: EvalResult[], k?: number): number {
    let totalPrecision = 0;
    
    for (const result of results) {
      const retrieved = k ? result.retrievedDocs.slice(0, k) : result.retrievedDocs;
      const relevant = retrieved.filter(doc => result.relevantDocs.includes(doc));
      const precision = retrieved.length > 0 ? relevant.length / retrieved.length : 0;
      totalPrecision += precision;
    }
    
    return totalPrecision / results.length;
  }

  static recall(results: EvalResult[], k?: number): number {
    let totalRecall = 0;
    
    for (const result of results) {
      const retrieved = k ? result.retrievedDocs.slice(0, k) : result.retrievedDocs;
      const relevant = retrieved.filter(doc => result.relevantDocs.includes(doc));
      const recall = result.relevantDocs.length > 0 ? relevant.length / result.relevantDocs.length : 0;
      totalRecall += recall;
    }
    
    return totalRecall / results.length;
  }
}

export class GenerationMetrics {
  static rougeL(generated: string, reference: string): number {
    const generatedTokens = this.tokenize(generated);
    const referenceTokens = this.tokenize(reference);
    
    const lcs = this.longestCommonSubsequence(generatedTokens, referenceTokens);
    const precision = lcs / generatedTokens.length;
    const recall = lcs / referenceTokens.length;
    
    return precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  }

  static bleu(generated: string, reference: string, n: number = 4): number {
    const generatedTokens = this.tokenize(generated);
    const referenceTokens = this.tokenize(reference);
    
    if (generatedTokens.length === 0) return 0;
    
    let totalScore = 0;
    for (let i = 1; i <= n; i++) {
      const score = this.nGramPrecision(generatedTokens, referenceTokens, i);
      totalScore += Math.log(score + 1e-8); // Add small epsilon to avoid log(0)
    }
    
    // Brevity penalty
    const bp = generatedTokens.length >= referenceTokens.length ? 
      1 : Math.exp(1 - referenceTokens.length / generatedTokens.length);
    
    return bp * Math.exp(totalScore / n);
  }

  private static tokenize(text: string): string[] {
    return text.toLowerCase().split(/\s+/).filter(token => token.length > 0);
  }

  private static longestCommonSubsequence(seq1: string[], seq2: string[]): number {
    const dp: number[][] = Array(seq1.length + 1).fill(null).map(() => Array(seq2.length + 1).fill(0));
    
    for (let i = 1; i <= seq1.length; i++) {
      for (let j = 1; j <= seq2.length; j++) {
        if (seq1[i - 1] === seq2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
        }
      }
    }
    
    return dp[seq1.length][seq2.length];
  }

  private static nGramPrecision(generated: string[], reference: string[], n: number): number {
    const generatedNGrams = this.getNGrams(generated, n);
    const referenceNGrams = this.getNGrams(reference, n);
    
    if (generatedNGrams.length === 0) return 0;
    
    let matches = 0;
    const referenceCounts = new Map<string, number>();
    
    // Count reference n-grams
    for (const ngram of referenceNGrams) {
      referenceCounts.set(ngram, (referenceCounts.get(ngram) || 0) + 1);
    }
    
    // Count matches
    for (const ngram of generatedNGrams) {
      if (referenceCounts.has(ngram) && referenceCounts.get(ngram)! > 0) {
        matches++;
        referenceCounts.set(ngram, referenceCounts.get(ngram)! - 1);
      }
    }
    
    return matches / generatedNGrams.length;
  }

  private static getNGrams(tokens: string[], n: number): string[] {
    const ngrams: string[] = [];
    for (let i = 0; i <= tokens.length - n; i++) {
      ngrams.push(tokens.slice(i, i + n).join(' '));
    }
    return ngrams;
  }

  static answerF1(generated: string, reference: string): number {
    const generatedTokens = new Set(this.tokenize(generated));
    const referenceTokens = new Set(this.tokenize(reference));
    
    const intersection = new Set([...generatedTokens].filter(x => referenceTokens.has(x)));
    
    const precision = generatedTokens.size > 0 ? intersection.size / generatedTokens.size : 0;
    const recall = referenceTokens.size > 0 ? intersection.size / referenceTokens.size : 0;
    
    return precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  }
}

export class CitationMetrics {
  static citationPrecision(generatedCitations: string[], actualSources: string[]): number {
    if (generatedCitations.length === 0) return 0;
    
    const correctCitations = generatedCitations.filter(citation => 
      actualSources.some(source => citation.includes(source))
    );
    
    return correctCitations.length / generatedCitations.length;
  }

  static citationRecall(generatedCitations: string[], actualSources: string[]): number {
    if (actualSources.length === 0) return 1; // No sources to cite
    
    const citedSources = actualSources.filter(source =>
      generatedCitations.some(citation => citation.includes(source))
    );
    
    return citedSources.length / actualSources.length;
  }

  static citationF1(generatedCitations: string[], actualSources: string[]): number {
    const precision = this.citationPrecision(generatedCitations, actualSources);
    const recall = this.citationRecall(generatedCitations, actualSources);
    
    return precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  }
}

export class PerformanceMetrics {
  static averageLatency(results: EvalResult[]): number {
    const totalLatency = results.reduce((sum, result) => sum + result.latency, 0);
    return totalLatency / results.length;
  }

  static percentileLatency(results: EvalResult[], percentile: number): number {
    const latencies = results.map(result => result.latency).sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * latencies.length) - 1;
    return latencies[Math.max(0, index)];
  }

  static throughput(results: EvalResult[], durationMs: number): number {
    return (results.length / durationMs) * 1000; // queries per second
  }
}
