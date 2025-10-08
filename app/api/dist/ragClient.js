import axios from 'axios';
import { config } from './config.js';
import { logger } from './logger.js';
export async function searchRAG(request) {
    try {
        const { data } = await axios.post(`${config.embUrl}/search`, {
            namespace: request.namespace,
            query: request.query,
            top_k: request.topK ?? config.ragTopK
        }, { timeout: 10_000 });
        return data.results ?? [];
    }
    catch (error) {
        logger.error({ err: error, request }, 'Failed to search embeddings service');
        return [];
    }
}
export async function upsertRAGDocuments(namespace) {
    await axios.post(`${config.embUrl}/reindex`, { namespace }, {
        timeout: 120_000
    });
}
