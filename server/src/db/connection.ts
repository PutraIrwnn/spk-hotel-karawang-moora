import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath, {
    timeout: 5000,
    enableForeignKeyConstraints: true,
  });

  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
  `);

  return db;
}

export function runInTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    try {
      if (db.isTransaction) {
        db.exec('ROLLBACK;');
      }
    } catch {
      // Ignore rollback errors if connection already closed or transaction ended
    }
    throw error;
  }
}

export function cloneRow<T extends Record<string, unknown>>(row: unknown): T {
  return Object.assign({}, row) as T;
}

export function cloneRows<T extends Record<string, unknown>>(rows: unknown[]): T[] {
  return rows.map((row) => Object.assign({}, row) as T);
}

export function closeDatabaseGracefully(db: DatabaseSync): void {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Ignore checkpoint failure for :memory: or read-only handles
  }
  try {
    db.close();
  } catch {
    // Ignore already-closed errors
  }
}
