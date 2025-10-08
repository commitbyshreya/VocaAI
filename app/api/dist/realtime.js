import WebSocket, { WebSocketServer } from 'ws';
import { pipeline } from './pipeline.js';
import { logger } from './logger.js';
export function attachRealtime(server, options) {
    const wss = new WebSocketServer({ server, path: options.path });
    wss.on('connection', (ws, request) => {
        const url = new URL(request.url ?? '', `http://${request.headers.host}`);
        const scenarioId = url.searchParams.get('scenarioId') ?? undefined;
        const callId = url.searchParams.get('callId') ?? undefined;
        const customerName = url.searchParams.get('customerName') ?? undefined;
        const { sessionId, callId: sessionCallId } = pipeline.createSession({
            scenarioId,
            customerName,
            callId: callId ?? undefined
        });
        logger.info({ sessionId, callId: sessionCallId }, 'Realtime session created');
        ws.send(JSON.stringify({
            type: 'session_ready',
            sessionId,
            callId: sessionCallId
        }));
        const partialHandler = (payload) => {
            ws.send(JSON.stringify({ type: 'stt_partial', text: payload.text, final: payload.isFinal }));
        };
        const agentHandler = (payload) => {
            ws.send(JSON.stringify({ type: 'agent_text', text: payload.text }));
        };
        const ttsHandler = (chunk) => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(chunk, { binary: true });
            }
        };
        pipeline.onPartial(sessionId, partialHandler);
        pipeline.onAgentText(sessionId, agentHandler);
        pipeline.onTTSChunk(sessionId, ttsHandler);
        ws.on('message', async (data, isBinary) => {
            try {
                if (isBinary || Buffer.isBuffer(data)) {
                    await pipeline.ingestAudio(sessionId, Buffer.from(data));
                    return;
                }
                const payload = JSON.parse(data.toString());
                if (payload.type === 'user_text') {
                    await pipeline.handleUserText(sessionId, payload.text);
                }
                else if (payload.type === 'barge_in') {
                    // Barge-in triggers TTS abort in pipeline by sending empty text
                    await pipeline.handleUserText(sessionId, '');
                }
            }
            catch (error) {
                logger.error({ err: error }, 'Failed to handle realtime message');
            }
        });
        ws.on('close', () => {
            pipeline.close(sessionId);
            logger.info({ sessionId }, 'Realtime session closed');
        });
    });
    return wss;
}
