import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { env, paths } from '../env';
import { DDL, COLUMN_MIGRATIONS, POST_MIGRATION_DDL } from './ddl';
import { ensureRoadAwardsCutover, migrateActivityKinds } from './migrations';
import * as schema from './schema';

let sqlite: Database.Database | null = null;
let dbInstance: BetterSQLite3Database<typeof schema> | null = null;

function applyColumnMigrations(database: Database.Database): void {
  for (const migration of COLUMN_MIGRATIONS) {
    const columns = database.prepare(`PRAGMA table_info(${migration.table})`).all() as Array<{ name: string }>;
    if (!columns.some((c) => c.name === migration.column)) {
      database.exec(migration.ddl);
    }
  }
}

export function initDb(): BetterSQLite3Database<typeof schema> {  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(paths.sqlite), { recursive: true });
  fs.mkdirSync(paths.media, { recursive: true });

  sqlite = new Database(paths.sqlite);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.exec(DDL);
  applyColumnMigrations(sqlite);
  sqlite.exec(POST_MIGRATION_DDL);
  migrateActivityKinds(sqlite);
  ensureRoadAwardsCutover(sqlite);

  dbInstance = drizzle(sqlite, { schema });
  return dbInstance;
}

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (!dbInstance) return initDb();
  return dbInstance;
}

export function getSqlite(): Database.Database {
  if (!sqlite) initDb();
  return sqlite as Database.Database;
}

export function closeDb(): void {
  if (sqlite) {
    sqlite.close();
    sqlite = null;
    dbInstance = null;
  }
}

export { schema };
export type DB = BetterSQLite3Database<typeof schema>;
export { env };
