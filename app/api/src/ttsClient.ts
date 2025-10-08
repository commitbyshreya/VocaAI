import axios from 'axios';
import { Readable } from 'node:stream';
import { config } from './config.js';
import { logger } from './logger.js';

export type TTSOptions = {
  voice?: string;
  format?: 'wav' | 'pcm16';
};

export async function streamTTS(
  text: string,
  onChunk: (chunk: Buffer) => void,
  options: TTSOptions & { signal?: AbortSignal } = {}
): Promise<void> {
  try {
    const response = await axios.post<Readable>(
      `${config.ttsUrl}/synthesize`,
      {
        text: text.trim(),
        voice: options.voice ?? 'en_US-amy-medium',
        format: options.format ?? 'pcm16'
      },
      {
        responseType: 'stream',
        signal: options.signal,
        timeout: 60_000
      }
    );

    await new Promise<void>((resolve, reject) => {
      response.data.on('data', (chunk: Buffer) => onChunk(chunk));
      response.data.on('end', () => resolve());
      response.data.on('error', reject);
    });
  } catch (error) {
    logger.error({ err: error }, 'Failed to stream TTS audio');
    throw error;
  }
}
