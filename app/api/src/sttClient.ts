import WebSocket from 'ws';
import { config } from './config.js';
import { logger } from './logger.js';
import { TypedEmitter } from './utils/typedEmitter.js';

export type STTPartialEvent = {
  text: string;
  isFinal: boolean;
};

export class STTStream extends TypedEmitter<{
  partial: (event: STTPartialEvent) => void;
  error: (error: Error) => void;
  close: () => void;
}> {
  private ws: WebSocket;
  private readyPromise: Promise<void>;

  constructor(public readonly sessionId: string) {
    super();
    this.ws = new WebSocket(`${config.sttWsUrl}?sessionId=${encodeURIComponent(sessionId)}`);
    this.readyPromise = new Promise((resolve, reject) => {
      this.ws.once('open', resolve);
      this.ws.once('error', reject);
    });
    this.ws.on('message', (data) => {
      try {
        const payload = JSON.parse(data.toString());
        if (payload.type === 'partial') {
          this.emit('partial', {
            text: payload.text,
            isFinal: Boolean(payload.final)
          });
        }
      } catch (error) {
        logger.warn({ err: error }, 'Failed to parse STT message');
      }
    });
    this.ws.on('close', () => this.emit('close'));
    this.ws.on('error', (err) => this.emit('error', err));
  }

  async send(chunk: Buffer): Promise<void> {
    await this.readyPromise;
    this.ws.send(chunk);
  }

  close(): void {
    this.ws.close();
  }
}

export class STTClient {
  createStream(sessionId: string): STTStream {
    return new STTStream(sessionId);
  }
}

export const sttClient = new STTClient();
