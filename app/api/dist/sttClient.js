import WebSocket from 'ws';
import { config } from './config.js';
import { logger } from './logger.js';
import { TypedEmitter } from './utils/typedEmitter.js';
export class STTStream extends TypedEmitter {
    sessionId;
    ws;
    readyPromise;
    constructor(sessionId) {
        super();
        this.sessionId = sessionId;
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
            }
            catch (error) {
                logger.warn({ err: error }, 'Failed to parse STT message');
            }
        });
        this.ws.on('close', () => this.emit('close'));
        this.ws.on('error', (err) => this.emit('error', err));
    }
    async send(chunk) {
        await this.readyPromise;
        this.ws.send(chunk);
    }
    close() {
        this.ws.close();
    }
}
export class STTClient {
    createStream(sessionId) {
        return new STTStream(sessionId);
    }
}
export const sttClient = new STTClient();
