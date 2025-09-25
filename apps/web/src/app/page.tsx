'use client';

import { useState } from 'react';
import { Search, Upload, BarChart3, Github, Star } from 'lucide-react';
import { SearchInterface } from '@/components/SearchInterface';
import { UploadInterface } from '@/components/UploadInterface';
import { EvalInterface } from '@/components/EvalInterface';

type Tab = 'search' | 'upload' | 'eval';

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('search');

  const tabs = [
    { id: 'search' as Tab, label: 'Search & Ask', icon: Search, description: 'Query with retrieval inspection' },
    { id: 'upload' as Tab, label: 'Upload Docs', icon: Upload, description: 'Ingest documents' },
    { id: 'eval' as Tab, label: 'Evaluation', icon: BarChart3, description: 'Run benchmarks' },
  ];

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b bg-white/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">R</span>
                </div>
                <h1 className="text-xl font-bold text-gray-900">RAG Kitchen</h1>
              </div>
              <div className="hidden md:flex items-center space-x-2 text-sm text-gray-500">
                <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full">v0.1.0</span>
                <span>Production-Ready RAG Baseline</span>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <a
                href="https://github.com/yourusername/rag-kitchen"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                <Github className="w-5 h-5" />
                <span className="hidden md:inline">GitHub</span>
              </a>
              <button className="flex items-center space-x-2 bg-yellow-100 hover:bg-yellow-200 text-yellow-800 px-3 py-1 rounded-full transition-colors">
                <Star className="w-4 h-4" />
                <span className="text-sm font-medium">Star</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="border-b bg-white/30 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 py-4 px-1 border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-medium">{tab.label}</div>
                    <div className="text-xs text-gray-500">{tab.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'search' && <SearchInterface />}
        {activeTab === 'upload' && <UploadInterface />}
        {activeTab === 'eval' && <EvalInterface />}
      </main>

      {/* Footer */}
      <footer className="border-t bg-white/30 backdrop-blur-sm mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Architecture</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Hybrid Retrieval (Dense + BM25)</li>
                <li>• LLM Cross-Encoder Reranking</li>
                <li>• Question-Focused Compression</li>
                <li>• Citation-Aware Generation</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Features</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Full Observability (OpenTelemetry)</li>
                <li>• Built-in Evaluation Suite</li>
                <li>• Pluggable Components</li>
                <li>• Docker Compose Setup</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Tech Stack</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• TypeScript + Node.js</li>
                <li>• Qdrant + Typesense</li>
                <li>• OpenAI + Hono + Next.js</li>
                <li>• Tailwind + Recharts</li>
              </ul>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t text-center text-sm text-gray-500">
            <p>Built with ❤️ for the RAG community • MIT License</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
