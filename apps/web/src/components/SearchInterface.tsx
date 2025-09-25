'use client';

import { useState, useRef } from 'react';
import { Search, Send, Clock, Zap, Target, Eye, Copy, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface SearchResult {
  id: string;
  text: string;
  score: number;
  metadata: any;
  reason?: string;
}

interface PipelineStep {
  name: string;
  duration: number;
  output?: any;
}

interface SearchResponse {
  answer: string;
  citations: Array<{
    id: string;
    source: string;
    text: string;
    url?: string;
  }>;
  confidence: number;
  metadata: {
    totalLatency: number;
    retrievedCount: number;
    rerankedCount: number;
    originalTokens: number;
    compressedTokens: number;
    steps: PipelineStep[];
  };
}

export function SearchInterface() {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSteps, setShowSteps] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to get response');
      }

      setResult(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const exampleQueries = [
    "How does hybrid retrieval work?",
    "What are the benefits of reranking?",
    "Explain question-focused compression",
    "How do you evaluate RAG systems?"
  ];

  return (
    <div className="space-y-6">
      {/* Search Form */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything about your knowledge base..."
              className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={!query.trim() || isLoading}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1.5 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          {/* Example Queries */}
          <div className="flex flex-wrap gap-2">
            {exampleQueries.map((example, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setQuery(example)}
                className="text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-full transition-colors"
              >
                {example}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <div className="flex items-center space-x-3">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
            <span className="text-gray-600">Processing your query...</span>
          </div>
          <div className="mt-4 space-y-2">
            <div className="h-2 bg-gray-200 rounded-full">
              <div className="h-2 bg-blue-500 rounded-full animate-pulse" style={{ width: '60%' }}></div>
            </div>
            <div className="text-xs text-gray-500">Retrieving relevant documents...</div>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="text-red-800 font-medium">Error</div>
          <div className="text-red-600 text-sm mt-1">{error}</div>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Answer */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Answer</h2>
                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  <div className="flex items-center space-x-1">
                    <Clock className="w-4 h-4" />
                    <span>{result.metadata.totalLatency}ms</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Target className="w-4 h-4" />
                    <span>{Math.round(result.confidence * 100)}%</span>
                  </div>
                </div>
              </div>

              <div className="prose max-w-none">
                <div className="text-gray-900 whitespace-pre-wrap">{result.answer}</div>
              </div>

              {/* Citations */}
              {result.citations.length > 0 && (
                <div className="mt-6 pt-4 border-t">
                  <h3 className="font-medium text-gray-900 mb-3">References</h3>
                  <div className="space-y-2">
                    {result.citations.map((citation, index) => (
                      <div key={citation.id} className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                        <div className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-gray-900">{citation.source}</div>
                          <div className="text-sm text-gray-600 mt-1">{citation.text}</div>
                          {citation.url && (
                            <a
                              href={citation.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1 text-xs text-blue-600 hover:text-blue-800 mt-2"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>View source</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar - Pipeline Inspection */}
          <div className="space-y-6">
            {/* Metrics */}
            <div className="bg-white rounded-lg shadow-sm border p-4">
              <h3 className="font-medium text-gray-900 mb-3">Metrics</h3>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Retrieved</span>
                  <span className="font-medium">{result.metadata.retrievedCount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Reranked</span>
                  <span className="font-medium">{result.metadata.rerankedCount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Tokens</span>
                  <span className="font-medium">
                    {result.metadata.compressedTokens} / {result.metadata.originalTokens}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Compression</span>
                  <span className="font-medium">
                    {Math.round((1 - result.metadata.compressedTokens / result.metadata.originalTokens) * 100)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Pipeline Steps */}
            <div className="bg-white rounded-lg shadow-sm border p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-medium text-gray-900">Pipeline</h3>
                <button
                  onClick={() => setShowSteps(!showSteps)}
                  className="text-sm text-blue-600 hover:text-blue-800 flex items-center space-x-1"
                >
                  <Eye className="w-4 h-4" />
                  <span>{showSteps ? 'Hide' : 'Show'} Details</span>
                </button>
              </div>

              <div className="space-y-2">
                {result.metadata.steps.map((step, index) => (
                  <div key={index} className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 capitalize">{step.name.replace('_', ' ')}</span>
                    <span className="font-medium">{step.duration}ms</span>
                  </div>
                ))}
              </div>

              <AnimatePresence>
                {showSteps && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="mt-4 pt-4 border-t space-y-3"
                  >
                    {result.metadata.steps.map((step, index) => (
                      <div key={index} className="text-xs">
                        <div className="font-medium text-gray-700">{step.name}</div>
                        {step.output && (
                          <div className="mt-1 p-2 bg-gray-50 rounded text-gray-600">
                            <pre className="whitespace-pre-wrap">
                              {JSON.stringify(step.output, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow-sm border p-4">
              <h3 className="font-medium text-gray-900 mb-3">Actions</h3>
              <div className="space-y-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(result.answer);
                  }}
                  className="w-full flex items-center space-x-2 text-sm text-gray-600 hover:text-gray-800 p-2 hover:bg-gray-50 rounded"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy Answer</span>
                </button>
                <button
                  onClick={() => {
                    const data = JSON.stringify(result, null, 2);
                    navigator.clipboard.writeText(data);
                  }}
                  className="w-full flex items-center space-x-2 text-sm text-gray-600 hover:text-gray-800 p-2 hover:bg-gray-50 rounded"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy Debug Data</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
