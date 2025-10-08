import axios from 'axios';
import { config } from './config.js';
import { logger } from './logger.js';
export async function streamTTS(text, onChunk, options = {}) {
    try {
        const response = await axios.post(`${config.ttsUrl}/synthesize`, {
            text: text.trim(),
            voice: options.voice ?? 'en_US-amy-medium',
            format: options.format ?? 'pcm16'
        }, {
            responseType: 'stream',
            signal: options.signal,
            timeout: 60_000
        });
        await new Promise((resolve, reject) => {
            response.data.on('data', (chunk) => onChunk(chunk));
            response.data.on('end', () => resolve());
            response.data.on('error', reject);
        });
    }
    catch (error) {
        logger.error({ err: error }, 'Failed to stream TTS audio');
        throw error;
    }
}
