import Typesense from 'typesense';
import { Document, SearchResult, Retriever } from '../types';

export class TypesenseRetriever implements Retriever {
  private client: Typesense.Client;
  private collectionName: string;
  private schema: any;

  constructor(
    nodes: { host: string; port: number; protocol: string }[],
    apiKey: string,
    collectionName: string
  ) {
    this.client = new Typesense.Client({
      nodes,
      apiKey,
      connectionTimeoutSeconds: 10,
    });
    this.collectionName = collectionName;
    this.schema = {
      name: collectionName,
      fields: [
        { name: 'id', type: 'string' },
        { name: 'text', type: 'string' },
        { name: 'source', type: 'string', facet: true },
        { name: 'title', type: 'string', optional: true },
        { name: 'page', type: 'int32', optional: true },
        { name: 'line', type: 'int32', optional: true },
        { name: 'url', type: 'string', optional: true },
      ],
      default_sorting_field: 'id'
    };
  }

  async initialize(): Promise<void> {
    try {
      // Check if collection exists
      try {
        await this.client.collections(this.collectionName).retrieve();
      } catch (error) {
        // Collection doesn't exist, create it
        await this.client.collections().create(this.schema);
        console.log(`Created Typesense collection: ${this.collectionName}`);
      }
    } catch (error) {
      console.error('Typesense initialization error:', error);
      throw error;
    }
  }

  async retrieve(query: string, k: number): Promise<SearchResult[]> {
    try {
      const searchParameters = {
        q: query,
        query_by: 'text,title',
        limit: k,
        per_page: k,
        highlight_full_fields: 'text',
        snippet_threshold: 30,
        num_typos: 2,
        typo_tokens_threshold: 1,
        drop_tokens_threshold: 1,
        pinned_hits: '',
        hidden_hits: '',
      };

      const searchResult = await this.client
        .collections(this.collectionName)
        .documents()
        .search(searchParameters);

      if (!searchResult.hits) return [];

      return searchResult.hits.map((hit: any) => ({
        id: hit.document.id,
        text: hit.document.text,
        score: hit.text_match / 100, // Normalize Typesense score to 0-1
        metadata: {
          source: hit.document.source,
          page: hit.document.page,
          line: hit.document.line,
          title: hit.document.title,
          url: hit.document.url,
        },
        reason: `BM25 retrieval (text_match: ${hit.text_match})`
      }));
    } catch (error) {
      console.error('Typesense retrieval error:', error);
      throw error;
    }
  }

  async addDocuments(documents: Document[]): Promise<void> {
    try {
      const typesenseDocuments = documents.map(doc => ({
        id: doc.id,
        text: doc.text,
        source: doc.metadata.source,
        title: doc.metadata.title || '',
        page: doc.metadata.page || 0,
        line: doc.metadata.line || 0,
        url: doc.metadata.url || '',
      }));

      // Batch import for better performance
      const importResult = await this.client
        .collections(this.collectionName)
        .documents()
        .import(typesenseDocuments, { action: 'upsert' });

      const failed = importResult.filter((result: any) => !result.success);
      if (failed.length > 0) {
        console.warn(`Failed to import ${failed.length} documents:`, failed);
      }

      console.log(`Added ${documents.length - failed.length} documents to Typesense`);
    } catch (error) {
      console.error('Typesense add documents error:', error);
      throw error;
    }
  }

  async updateDocument(document: Document): Promise<void> {
    await this.addDocuments([document]);
  }

  async deleteDocument(id: string): Promise<void> {
    try {
      await this.client
        .collections(this.collectionName)
        .documents(id)
        .delete();
    } catch (error) {
      console.error('Typesense delete error:', error);
      throw error;
    }
  }

  async getDocument(id: string): Promise<Document | null> {
    try {
      const doc = await this.client
        .collections(this.collectionName)
        .documents(id)
        .retrieve();

      return {
        id: doc.id,
        text: doc.text,
        metadata: {
          source: doc.source,
          page: doc.page,
          line: doc.line,
          title: doc.title,
          url: doc.url,
        }
      };
    } catch (error) {
      console.error('Typesense get document error:', error);
      return null;
    }
  }

  async clear(): Promise<void> {
    try {
      await this.client.collections(this.collectionName).delete();
      await this.initialize();
    } catch (error) {
      console.error('Typesense clear error:', error);
      throw error;
    }
  }

  // Advanced search with filters
  async searchWithFilters(
    query: string, 
    k: number, 
    filters?: { source?: string; page?: number }
  ): Promise<SearchResult[]> {
    const searchParameters: any = {
      q: query,
      query_by: 'text,title',
      limit: k,
      per_page: k,
      highlight_full_fields: 'text',
    };

    if (filters) {
      const filterBy: string[] = [];
      if (filters.source) filterBy.push(`source:=${filters.source}`);
      if (filters.page) filterBy.push(`page:=${filters.page}`);
      if (filterBy.length > 0) {
        searchParameters.filter_by = filterBy.join(' && ');
      }
    }

    const searchResult = await this.client
      .collections(this.collectionName)
      .documents()
      .search(searchParameters);

    if (!searchResult.hits) return [];

    return searchResult.hits.map((hit: any) => ({
      id: hit.document.id,
      text: hit.document.text,
      score: hit.text_match / 100,
      metadata: {
        source: hit.document.source,
        page: hit.document.page,
        line: hit.document.line,
        title: hit.document.title,
        url: hit.document.url,
      },
      reason: `BM25 with filters (text_match: ${hit.text_match})`
    }));
  }
}
