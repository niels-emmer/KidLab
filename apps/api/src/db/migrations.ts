import type Database from 'better-sqlite3';

/**
 * One-shot schema migrations that `CREATE TABLE IF NOT EXISTS` cannot express.
 *
 * `activity_events.kind` carries a SQLite CHECK, so the P4 kinds cannot be added
 * with ALTER TABLE. Rebuild the table once behind a settings sentinel, copying
 * every row and recreating the indexes. A family install has hundreds of rows;
 * this is milliseconds. The sentinel makes a re-run a no-op.
 */

export const ROAD_AWARDS_CUTOVER_KEY = 'road_awards_cutover_v1';
const ACTIVITY_KINDS_SENTINEL = 'schema_activity_kinds_v2';

const OLD_KINDS = "'lesson','challenge','project','version','agent_test','streak'";
const NEW_KINDS = `${OLD_KINDS},'lesson_mastered','chapter','road'`;

export function migrateActivityKinds(db: Database.Database): void {
  const done = db.prepare('SELECT 1 FROM settings WHERE key = ?').get(ACTIVITY_KINDS_SENTINEL);
  if (done) return;

  db.exec('BEGIN');
  try {
    db.exec(`
      CREATE TABLE activity_events_new (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN (${NEW_KINDS})),
        slug TEXT NOT NULL,
        points INTEGER NOT NULL,
        meta TEXT,
        created_at INTEGER NOT NULL
      );
      INSERT INTO activity_events_new (id, profile_id, kind, slug, points, meta, created_at)
        SELECT id, profile_id, kind, slug, points, meta, created_at FROM activity_events;
      DROP TABLE activity_events;
      ALTER TABLE activity_events_new RENAME TO activity_events;
      CREATE UNIQUE INDEX activity_events_unique_idx
        ON activity_events(profile_id, kind, slug);
      CREATE INDEX activity_events_profile_time_idx
        ON activity_events(profile_id, created_at);
      CREATE INDEX activity_events_time_idx ON activity_events(created_at);
    `);
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(
      ACTIVITY_KINDS_SENTINEL,
      JSON.stringify({ at: Date.now() }),
    );
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/**
 * The no-retro-pay marker. Set at the first boot after P4; any evidence
 * (`progress.created_at`) before it is grandfathered and never pays a path
 * award. A lesson completed after it pays normally. A setting, not call order,
 * is the boundary.
 */
export function ensureRoadAwardsCutover(db: Database.Database): void {
  const row = db.prepare('SELECT 1 FROM settings WHERE key = ?').get(ROAD_AWARDS_CUTOVER_KEY);
  if (row) return;
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(
    ROAD_AWARDS_CUTOVER_KEY,
    JSON.stringify({ at: Date.now() }),
  );
}
