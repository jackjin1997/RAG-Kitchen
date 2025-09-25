import { QdrantClient } from '@qdrant/js-client-rest';
import { Document, SearchResult, Retriever, EmbeddingProvider } from '../types';

export class QdrantRetriever implements Retriever {
  private client: QdrantClient;
  private collectionName: string;
  private embeddingProvider: EmbeddingProvider;

  constructor(
    url: string,
    collectionName: string,
    embeddingProvider: EmbeddingProvider,
    apiKey?: string
  ) {
    this.client = new QdrantClient({ 
      url, 
      apiKey 
    });
    this.collectionName = collectionName;
    this.embeddingProvider = embeddingProvider;
  }

  async initialize(): Promise<void> {
    try {
      // Check if collection exists
      const collections = await this.client.getCollections();
      const exists = collections.collections.some(c => c.name === this.collectionName);
      
      if (!exists) {
        await this.client.createCollection(this.collectionName, {
          vectors: {
            size: this.embeddingProvider.getDimension(),
            distance: 'Cosine'
          },
          optimizers_config: {
            default_segment_number: 2,
          },
          replication_factor: 1,
        });
        console.log(`Created Qdrant collection: ${this.collectionName}`);
      }
    } catch (error) {
      console.error('Qdrant initialization error:', error);
      throw error;
    }
  }

  async retrieve(query: string, k: number): Promise<SearchResult[]> {
    try {
      const queryEmbedding = await this.embeddingProvider.embedQuery(query);
      
      const searchResult = await this.client.search(this.collectionName, {
        vector: queryEmbedding,
        limit: k,
        with_payload: true,
        with_vector: false,
      });

      return searchResult.map(point => ({
        id: point.id.toString(),
        text: point.payload?.text as string,
        score: point.score,
        metadata: {
          source: point.payload?.source as string,
          page: point.payload?.page as number,
          line: point.payload?.line as number,
          title: point.payload?.title as string,
          url: point.payload?.url as string,
          ...point.payload?.metadata as any,
        },
        reason: `Dense retrieval (cosine similarity: ${point.score.toFixed(3)})`
      }));
    } catch (error) {
      console.error('Qdrant retrieval error:', error);
      throw error;
    }
  }

  async addDocuments(documents: Document[]): Promise<void> {
    try {
      // Generate embeddings for all documents
      const texts = documents.map(doc => doc.text);
      const embeddings = await this.embeddingProvider.embed(texts);

      const points = documents.map((doc, index) => ({
        id: doc.id,
        vector: doc.embedding || embeddings[index],
        payload: {
          text: doc.text,
          source: doc.metadata.source,
          page: doc.metadata.page,
          line: doc.metadata.line,
          title: doc.metadata.title,
          url: doc.metadata.url,
          metadata: doc.metadata,
        }
      }));

      await this.client.upsert(this.collectionName, {
        wait: true,
        points
      });

      console.log(`Added ${documents.length} documents to Qdrant`);
    } catch (error) {
      console.error('Qdrant add documents error:', error);
      throw error;
    }
  }

  async updateDocument(document: Document): Promise<void> {
    await this.addDocuments([document]);
  }

  async deleteDocument(id: string): Promise<void> {
    try {
      await this.client.delete(this.collectionName, {
        wait: true,
        points: [id]
      });
    } catch (error) {
      console.error('Qdrant delete error:', error);
      throw error;
    }
  }

  async getDocument(id: string): Promise<Document | null> {
    try {
      const result = await this.client.retrieve(this.collectionName, {
        ids: [id],
        with_payload: true,
        with_vector: true,
      });

      if (result.length === 0) return null;

      const point = result[0];
      return {
        id: point.id.toString(),
        text: point.payload?.text as string,
        embedding: point.vector as number[],
        metadata: {
          source: point.payload?.source as string,
          page: point.payload?.page as number,
          line: point.payload?.line as number,
          title: point.payload?.title as string,
          url: point.payload?.url as string,
          ...point.payload?.metadata as any,
        }
      };
    } catch (error) {
      console.error('Qdrant get document error:', error);
      return null;
    }
  }

  async clear(): Promise<void> {
    try {
      await this.client.deleteCollection(this.collectionName);
      await this.initialize();
    } catch (error) {
      console.error('Qdrant clear error:', error);
      throw error;
    }
  }
}
