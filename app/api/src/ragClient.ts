import axios from 'axios';
import { config } from './config.js';
import { logger } from './logger.js';

export type RAGSearchResult = {
  id: string;
  score: number;
  text: string;
  metadata?: Record<string, unknown>;
};

type SearchRequest = {
  namespace: string;
  query: string;
  topK?: number;
};

export async function searchRAG(request: SearchRequest): Promise<RAGSearchResult[]> {
  try {
    const { data } = await axios.post<{ results: RAGSearchResult[] }>(
      `${config.embUrl}/search`,
      {
        namespace: request.namespace,
        query: request.query,
        top_k: request.topK ?? config.ragTopK
      },
      { timeout: 10_000 }
    );
    return data.results ?? [];
  } catch (error) {
    logger.error({ err: error, request }, 'Failed to search embeddings service');
    return [];
  }
}

export async function upsertRAGDocuments(namespace: string): Promise<void> {
  await axios.post(
    `${config.embUrl}/reindex`,
    { namespace },
    {
      timeout: 120_000
    }
  );
}
