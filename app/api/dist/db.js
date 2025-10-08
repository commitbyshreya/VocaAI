import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { logger } from './logger.js';
import { config } from './config.js';
const dbPath = path.resolve(process.cwd(), config.sqlitePath);
const migrationsDir = path.resolve(process.cwd(), './db/migrations');
if (!fs.existsSync(path.dirname(dbPath))) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}
export const db = new Database(dbPath);
function runMigrations() {
    if (!fs.existsSync(migrationsDir)) {
        logger.warn({ migrationsDir }, 'No migrations directory present, skipping');
        return;
    }
    const files = fs
        .readdirSync(migrationsDir)
        .filter((file) => file.endsWith('.sql'))
        .sort();
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('CREATE TABLE IF NOT EXISTS __migrations (id TEXT PRIMARY KEY NOT NULL, applied_at DATETIME DEFAULT CURRENT_TIMESTAMP);');
    const appliedStmt = db.prepare('SELECT 1 FROM __migrations WHERE id = ?');
    const insertStmt = db.prepare('INSERT INTO __migrations (id) VALUES (?)');
    db.transaction(() => {
        for (const file of files) {
            if (appliedStmt.get(file)) {
                continue;
            }
            const fullPath = path.join(migrationsDir, file);
            const sql = fs.readFileSync(fullPath, 'utf-8');
            logger.info({ migration: file }, 'Applying migration');
            db.exec(sql);
            insertStmt.run(file);
        }
    })();
}
runMigrations();
