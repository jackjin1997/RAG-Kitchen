import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'RAG Kitchen - Production-Ready RAG Baseline',
  description: 'Plug-and-play RAG with hybrid retrieval, reranking, compression, and built-in evals',
  keywords: 'RAG, retrieval augmented generation, AI, machine learning, search, NLP',
  authors: [{ name: 'RAG Kitchen Team' }],
  openGraph: {
    title: 'RAG Kitchen',
    description: 'Production-ready RAG baseline with hybrid retrieval and observability',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-900">
          {children}
        </div>
      </body>
    </html>
  );
}
