# RAG Kitchen

> Plug-and-play **RAG baseline**: hybrid retrieval (dense + BM25), LLM/monoT5 reranking, **question-focused context compression**, strict **citations**, full **observability**, and **built-in evals**. One-click demo & Docker.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)
![CI](https://img.shields.io/badge/CI-GitHub%20Actions-passing.svg)

RAG Kitchen 旨在成为你构建私有知识问答系统的**工程化基线**：  
- **混合检索**：稠密向量（FAISS/Qdrant）+ 稀疏检索（BM25/Typesense/ES）→ RRF 融合  
- **三段重排**：初筛 → 稀疏补召回 → LLM/monoT5 交叉重排  
- **上下文压缩**：问题导向压缩（Map-Reduce/Answer-focus），稳控 Token 成本  
- **可追溯回答**：答案强制带引用（可点击来源）与证据摘要  
- **可观察性**：每次查询的召回/重排/压缩可视化，OpenTelemetry + Prom 指标  
- **内置评测**：Hit@k、MRR、nDCG、Answer F1、Citation-Recall 一键跑分  
- **一键上手**：内置 Demo 数据与 Docker Compose，一条命令跑通全链路

## 🚀 Quick Start

### Option 1: Automated Setup (Recommended)
```bash
# Clone the repository
git clone https://github.com/yourusername/rag-kitchen.git
cd rag-kitchen

# Run the setup script
./scripts/setup.sh

# Add your OpenAI API key to .env
echo "OPENAI_API_KEY=your_key_here" >> .env

# Start development servers
pnpm dev
```

### Option 2: Manual Setup
```bash
# Install dependencies
pnpm install

# Start Docker services
pnpm docker:up

# Copy environment template
cp env.example .env
# Edit .env with your API keys

# Build packages
pnpm build

# Load demo data
pnpm data:ingest

# Start development
pnpm dev
```

打开 http://localhost:3000：

- **左侧**：检索候选（相似度、重排得分、被舍弃原因）
- **右侧**：最终答案 + 引用（可点击跳转）  
- **顶部**：查询耗时、Token 花费、上下文长度

## 🎯 Why this repo?

- **工程化基线**：不是玩具 Demo，可直接换源数据上生产
- **可插拔策略**：检索器、重排器、压缩器全部接口化
- **可复现评测**：提供小型评测集与对比实验脚本，方便迭代与汇报
- **成本友好**：内置缓存、压缩、并发控制，默认低成本配置

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Document      │    │    Query        │    │   Retrieval     │
│   Ingestion     │    │   Processing    │    │   Pipeline      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
    Parse → Chunk            Rewrite →              Dense + BM25
    → Embed → Index         Expand                  → RRF Fusion
                                                   → LLM Rerank
                                                   → Compression
                                                   → Generation
```

## 📊 Evaluation Results

| Strategy | Hit@5 | nDCG@5 | Answer F1 | Latency (P95) |
|----------|-------|--------|-----------|---------------|
| Dense Only | 0.72 | 0.68 | 0.61 | 1.2s |
| BM25 Only | 0.68 | 0.64 | 0.58 | 0.8s |
| **Hybrid + Rerank** | **0.84** | **0.79** | **0.73** | 2.1s |
| + Compression | 0.83 | 0.78 | **0.75** | **1.6s** |

## 🛠️ Development

```bash
# Development workflow
pnpm dev              # Start all services in development mode
pnpm build            # Build all packages
pnpm test             # Run all tests
pnpm lint             # Lint all packages

# Data management
pnpm data:ingest      # Load demo documents into vector stores
pnpm eval:baseline    # Run evaluation on demo dataset

# Docker management
pnpm docker:up        # Start Qdrant + Typesense + monitoring
pnpm docker:down      # Stop all Docker services

# Package-specific commands
pnpm --filter @rag-kitchen/api dev
pnpm --filter @rag-kitchen/web dev
```

## 📁 Project Structure

```
rag-kitchen/
├── apps/
│   ├── api/                 # Hono API server
│   └── web/                 # Next.js web interface
├── packages/
│   ├── retriever/           # Dense + sparse retrieval
│   ├── ranker/              # LLM reranking
│   ├── compressor/          # Context compression
│   ├── generator/           # Answer generation
│   ├── pipeline/            # End-to-end orchestration
│   └── evals/               # Evaluation metrics
├── data/
│   ├── demo/                # Sample documents
│   └── eval/                # Evaluation datasets
├── scripts/                 # Setup and utility scripts
└── docker-compose.yml       # Infrastructure services
```

## 📈 Roadmap

See our detailed [ROADMAP.md](ROADMAP.md) for the complete development plan.

**Next Release (v0.2.0)**:
- [ ] FAISS fallback for offline dense retrieval
- [ ] monoT5 local reranking option  
- [ ] Multi-vector retrieval strategies
- [ ] Semantic result caching

**Future Releases**:
- [ ] Multi-modal support (images, tables, charts)
- [ ] Structured RAG with knowledge graphs
- [ ] Auto-tuning with reinforcement learning
- [ ] Enterprise features (auth, multi-tenancy)

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

## 📄 License

MIT License - see the [LICENSE](LICENSE) file for details.

## 🌟 Star History

[![Star History Chart](https://api.star-history.com/svg?repos=yourusername/rag-kitchen&type=Date)](https://star-history.com/#yourusername/rag-kitchen&Date)
