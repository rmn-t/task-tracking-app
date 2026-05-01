import path from 'node:path';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './schema';

export type DB = BetterSQLite3Database<typeof schema>;

const DB_PATH = (process.env.DATABASE_URL ?? 'file:./devlog.db').replace(/^file:/, '');
const MIGRATIONS_FOLDER = path.resolve(process.cwd(), 'drizzle');

let _db: DB | null = null;

export function getDb(): DB {
  if (_db) return _db;

  const sqlite = new Database(DB_PATH);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  const db = drizzle(sqlite, { schema });

  if (fs.existsSync(MIGRATIONS_FOLDER)) {
    migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  }

  _db = db;
  seedIfEmpty(sqlite, db);
  return db;
}

function seedIfEmpty(sqlite: Database.Database, db: DB) {
  if (process.env.DEVLOG_DISABLE_AUTOSEED === 'true') return;
  try {
    const row = sqlite.prepare('SELECT COUNT(*) AS c FROM tasks').get() as { c: number };
    if (row.c > 0) return;
  } catch {
    return;
  }
  // Lazy import to avoid pulling seed data into every server request after first boot.
  const { runSeed } = require('@/lib/db/seed') as typeof import('@/lib/db/seed');
  runSeed(db);
}
