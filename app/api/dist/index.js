import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { logger } from './logger.js';
import { attachRealtime } from './realtime.js';
import { attachSignaling } from './signaling.js';
import { listScenarios, getScenarioById, upsertScenario, deleteScenario } from './scenarioStore.js';
import { listCalls, listMessages, fetchCall, createCall, endCall, insertMessage } from './callStore.js';
import { getOrder } from './tools.js';
import { upsertRAGDocuments } from './ragClient.js';
const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/scenarios', (_req, res) => {
    res.json({ scenarios: listScenarios() });
});
app.post('/api/scenarios', (req, res) => {
    const payload = req.body;
    if (!payload?.id || !payload?.name) {
        res.status(400).json({ error: 'id and name are required' });
        return;
    }
    upsertScenario({
        id: payload.id,
        name: payload.name,
        description: payload.description ?? '',
        persona: payload.persona ?? '',
        isDefault: Boolean(payload.isDefault ?? payload.default)
    });
    res.status(204).send();
});
app.delete('/api/scenarios/:id', (req, res) => {
    deleteScenario(req.params.id);
    res.status(204).send();
});
app.post('/api/calls/start', (req, res) => {
    const { scenarioId, customerName } = req.body ?? {};
    const scenario = (scenarioId && getScenarioById(scenarioId)) ?? listScenarios()[0] ?? null;
    if (!scenario) {
        res.status(400).json({ error: 'No scenario available' });
        return;
    }
    const callId = crypto.randomUUID();
    createCall({ id: callId, scenarioId: scenario.id, customerName });
    const wsUrl = `/rt?scenarioId=${encodeURIComponent(scenario.id)}&callId=${encodeURIComponent(callId)}&customerName=${encodeURIComponent(customerName ?? '')}`;
    res.json({
        callId,
        rtcConfig: {
            iceServers: [{ urls: ['stun:stun.l.google.com:19302'] }]
        },
        wsUrl
    });
});
app.post('/api/calls/:id/end', (req, res) => {
    const { summary, sentiment } = req.body ?? {};
    endCall(req.params.id, summary, sentiment);
    res.status(204).send();
});
app.get('/api/calls', (req, res) => {
    const limit = Number(req.query.limit ?? 50);
    res.json({ calls: listCalls(limit) });
});
app.get('/api/calls/:id/transcript', (req, res) => {
    const call = fetchCall(req.params.id);
    if (!call) {
        res.status(404).json({ error: 'Call not found' });
        return;
    }
    res.json({ call, messages: listMessages(req.params.id) });
});
app.post('/api/rag/reindex', async (req, res) => {
    const { namespace } = req.body ?? {};
    if (!namespace) {
        res.status(400).json({ error: 'namespace is required' });
        return;
    }
    await upsertRAGDocuments(namespace);
    res.status(202).json({ status: 'reindexing started' });
});
app.get('/api/orders/:id', (req, res) => {
    const order = getOrder({ by: 'order_id', value: req.params.id });
    if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
    }
    res.json({ order });
});
app.post('/api/calls/:id/message', (req, res) => {
    const { role, text } = req.body ?? {};
    if (!role || !text) {
        res.status(400).json({ error: 'role and text are required' });
        return;
    }
    insertMessage({
        call_id: req.params.id,
        role,
        text,
        timestamp: new Date().toISOString()
    });
    res.status(204).send();
});
const server = http.createServer(app);
attachRealtime(server, { path: config.websocketPath });
attachSignaling(server, config.socketIoPath);
server.listen(config.port, config.host, () => {
    logger.info({ port: config.port }, 'API server listening');
});
