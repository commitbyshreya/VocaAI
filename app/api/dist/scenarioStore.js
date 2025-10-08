import { db } from './db.js';
function mapScenario(row) {
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        persona: row.persona,
        isDefault: row.is_default === 1
    };
}
export function listScenarios() {
    const stmt = db.prepare('SELECT * FROM scenarios ORDER BY name');
    const rows = stmt.all();
    return rows.map(mapScenario);
}
export function getScenarioById(id) {
    const stmt = db.prepare('SELECT * FROM scenarios WHERE id = ?');
    const row = stmt.get(id);
    return row ? mapScenario(row) : null;
}
export function getDefaultScenario() {
    const stmt = db.prepare('SELECT * FROM scenarios WHERE is_default = 1 LIMIT 1');
    const row = stmt.get();
    return row ? mapScenario(row) : null;
}
export function upsertScenario(scenario) {
    const stmt = db.prepare(`INSERT INTO scenarios (id, name, description, persona, is_default)
     VALUES (@id, @name, @description, @persona, @is_default)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       persona = excluded.persona,
       is_default = excluded.is_default`);
    stmt.run({
        id: scenario.id,
        name: scenario.name,
        description: scenario.description,
        persona: scenario.persona,
        is_default: scenario.isDefault ? 1 : 0
    });
    if (scenario.isDefault) {
        db.prepare('UPDATE scenarios SET is_default = 0 WHERE id != ?').run(scenario.id);
    }
}
export function deleteScenario(id) {
    const stmt = db.prepare('DELETE FROM scenarios WHERE id = ?');
    stmt.run(id);
}
