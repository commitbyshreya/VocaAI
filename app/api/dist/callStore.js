import { db } from './db.js';
export function createCall({ id, scenarioId, customerName }) {
    const stmt = db.prepare(`INSERT INTO calls (id, started_at, scenario_id, customer_name)
     VALUES (?, datetime('now'), ?, ?)`);
    stmt.run(id, scenarioId, customerName ?? null);
}
export function endCall(id, summary, sentiment) {
    const stmt = db.prepare(`UPDATE calls
     SET ended_at = datetime('now'), summary = COALESCE(?, summary), sentiment = COALESCE(?, sentiment)
     WHERE id = ?`);
    stmt.run(summary ?? null, sentiment ?? null, id);
}
export function insertMessage(message) {
    const stmt = db.prepare(`INSERT INTO messages (call_id, role, text, timestamp)
     VALUES (?, ?, ?, ?)`);
    stmt.run(message.call_id, message.role, message.text, message.timestamp);
}
export function fetchCall(id) {
    const stmt = db.prepare(`SELECT c.*, s.name AS scenario, s.description
     FROM calls c
     LEFT JOIN scenarios s ON s.id = c.scenario_id
     WHERE c.id = ?`);
    const row = stmt.get(id);
    return row ?? null;
}
export function listMessages(callId) {
    const stmt = db.prepare(`SELECT call_id, role, text, timestamp
     FROM messages
     WHERE call_id = ?
     ORDER BY timestamp`);
    return stmt.all(callId);
}
export function listCalls(limit = 100) {
    const stmt = db.prepare(`SELECT c.*, s.name AS scenario, s.description
     FROM calls c
     LEFT JOIN scenarios s ON s.id = c.scenario_id
     ORDER BY c.started_at DESC
     LIMIT ?`);
    return stmt.all(limit);
}
