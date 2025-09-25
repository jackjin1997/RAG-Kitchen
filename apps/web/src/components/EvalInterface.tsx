'use client';

import { useState } from 'react';
import { Play, BarChart3, TrendingUp, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const mockEvalData = [
  { strategy: 'Dense Only', hit_at_5: 0.72, ndcg_at_5: 0.68, answer_f1: 0.61, latency: 1200 },
  { strategy: 'BM25 Only', hit_at_5: 0.68, ndcg_at_5: 0.64, answer_f1: 0.58, latency: 800 },
  { strategy: 'Hybrid', hit_at_5: 0.84, ndcg_at_5: 0.79, answer_f1: 0.73, latency: 2100 },
  { strategy: 'Hybrid + Rerank', hit_at_5: 0.84, ndcg_at_5: 0.79, answer_f1: 0.73, latency: 2100 },
  { strategy: 'Hybrid + Compression', hit_at_5: 0.83, ndcg_at_5: 0.78, answer_f1: 0.75, latency: 1600 },
];

export function EvalInterface() {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState(mockEvalData);
  const [selectedMetric, setSelectedMetric] = useState<'hit_at_5' | 'ndcg_at_5' | 'answer_f1' | 'latency'>('hit_at_5');

  const runEvaluation = async () => {
    setIsRunning(true);
    
    // Simulate evaluation run
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    setIsRunning(false);
  };

  const metricLabels = {
    hit_at_5: 'Hit@5',
    ndcg_at_5: 'nDCG@5',
    answer_f1: 'Answer F1',
    latency: 'Latency (ms)'
  };

  return (
    <div className="space-y-6">
      {/* Evaluation Controls */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Evaluation Suite</h2>
            <p className="text-gray-600 mt-1">
              Run comprehensive benchmarks on different RAG strategies
            </p>
          </div>
          <button
            onClick={runEvaluation}
            disabled={isRunning}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isRunning ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Running...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>Run Evaluation</span>
              </>
            )}
          </button>
        </div>

        {/* Progress */}
        {isRunning && (
          <div className="mb-6">
            <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
              <span>Evaluating strategies...</span>
              <span>2/5 completed</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-blue-500 h-2 rounded-full animate-pulse" style={{ width: '40%' }}></div>
            </div>
          </div>
        )}

        {/* Configuration */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 border rounded-lg">
            <div className="font-medium text-gray-900 mb-2">Dataset</div>
            <select className="w-full p-2 border rounded text-sm">
              <option>Demo QA (50 questions)</option>
              <option>Full Benchmark (200 questions)</option>
            </select>
          </div>
          <div className="p-4 border rounded-lg">
            <div className="font-medium text-gray-900 mb-2">Strategies</div>
            <div className="text-sm text-gray-600">
              Dense, BM25, Hybrid, +Rerank, +Compression
            </div>
          </div>
          <div className="p-4 border rounded-lg">
            <div className="font-medium text-gray-900 mb-2">Metrics</div>
            <div className="text-sm text-gray-600">
              Hit@k, nDCG, Answer F1, Latency
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900">Results</h3>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600">Metric:</span>
            <select
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value as any)}
              className="p-1 border rounded text-sm"
            >
              {Object.entries(metricLabels).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Chart */}
        <div className="h-64 mb-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={results}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="strategy" 
                angle={-45}
                textAnchor="end"
                height={80}
                fontSize={12}
              />
              <YAxis fontSize={12} />
              <Tooltip />
              <Bar 
                dataKey={selectedMetric} 
                fill="#3B82F6"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Results Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 font-medium text-gray-900">Strategy</th>
                <th className="text-right py-2 font-medium text-gray-900">Hit@5</th>
                <th className="text-right py-2 font-medium text-gray-900">nDCG@5</th>
                <th className="text-right py-2 font-medium text-gray-900">Answer F1</th>
                <th className="text-right py-2 font-medium text-gray-900">Latency (ms)</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result, index) => (
                <tr key={index} className="border-b">
                  <td className="py-2 font-medium text-gray-900">{result.strategy}</td>
                  <td className="text-right py-2 text-gray-600">{result.hit_at_5.toFixed(3)}</td>
                  <td className="text-right py-2 text-gray-600">{result.ndcg_at_5.toFixed(3)}</td>
                  <td className="text-right py-2 text-gray-600">{result.answer_f1.toFixed(3)}</td>
                  <td className="text-right py-2 text-gray-600">{result.latency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Insights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center space-x-2 mb-2">
            <TrendingUp className="w-5 h-5 text-green-600" />
            <span className="font-medium text-gray-900">Best Strategy</span>
          </div>
          <div className="text-lg font-bold text-green-600">Hybrid + Compression</div>
          <div className="text-sm text-gray-600">Optimal balance of quality and speed</div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center space-x-2 mb-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <span className="font-medium text-gray-900">Avg Improvement</span>
          </div>
          <div className="text-lg font-bold text-blue-600">+23%</div>
          <div className="text-sm text-gray-600">vs. single retrieval methods</div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Clock className="w-5 h-5 text-orange-600" />
            <span className="font-medium text-gray-900">Latency Impact</span>
          </div>
          <div className="text-lg font-bold text-orange-600">-24%</div>
          <div className="text-sm text-gray-600">with compression enabled</div>
        </div>
      </div>

      {/* Export Options */}
      <div className="bg-white rounded-lg shadow-sm border p-4">
        <h3 className="font-medium text-gray-900 mb-3">Export Results</h3>
        <div className="flex space-x-3">
          <button className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded">
            Download CSV
          </button>
          <button className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded">
            Export Chart
          </button>
          <button className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded">
            Generate Report
          </button>
        </div>
      </div>
    </div>
  );
}
