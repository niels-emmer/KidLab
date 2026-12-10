/**
 * Idempotent schema bootstrap. We use explicit CREATE TABLE IF NOT EXISTS DDL
 * (rather than a generated migration folder) so a fresh container self-heals on
 * boot and re-running is always safe. The Drizzle schema in schema.ts is the
 * single source of truth for query shapes; these statements must stay in sync.
 */
export const DDL = `
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('explorer','builder')),
  daily_ai_limit INTEGER NOT NULL DEFAULT 50,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('explorer','builder','both')),
  ord INTEGER NOT NULL DEFAULT 0,
  content_md TEXT NOT NULL,
  diagram TEXT,
  video_url TEXT,
  video_path TEXT,
  starter TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'code',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS lessons_slug_idx ON lessons(slug);
CREATE INDEX IF NOT EXISTS lessons_ord_idx ON lessons(ord);

CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('explorer','builder','both')),
  ord INTEGER NOT NULL DEFAULT 0,
  instructions_md TEXT NOT NULL,
  starter_files TEXT NOT NULL,
  hints TEXT NOT NULL,
  checks TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'code',
  puzzle TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS challenges_slug_idx ON challenges(slug);
CREATE INDEX IF NOT EXISTS challenges_ord_idx ON challenges(ord);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  title TEXT NOT NULL,
  template TEXT NOT NULL,
  files TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS projects_profile_idx ON projects(profile_id);

CREATE TABLE IF NOT EXISTS project_versions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  label TEXT NOT NULL,
  files TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS project_versions_project_idx ON project_versions(project_id);

CREATE TABLE IF NOT EXISTS mentor_logs (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  provider TEXT NOT NULL,
  code TEXT NOT NULL,
  question TEXT,
  reply TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mentor_logs_profile_idx ON mentor_logs(profile_id);

CREATE TABLE IF NOT EXISTS ai_usage (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ai_usage_profile_day_idx ON ai_usage(profile_id, day);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

/**
 * Additive column migrations for databases created before a column existed.
 *
 * `CREATE TABLE IF NOT EXISTS` above is a no-op on an existing table, so any
 * column added after v1 is also listed here. Each entry is checked against
 * PRAGMA table_info and applied at most once, so this list is safe to grow and
 * safe to re-run on every boot. Table/column names are compile-time constants,
 * never user input.
 */
export const COLUMN_MIGRATIONS: Array<{ table: string; column: string; ddl: string }> = [
  {
    table: 'lessons',
    column: 'kind',
    ddl: "ALTER TABLE lessons ADD COLUMN kind TEXT NOT NULL DEFAULT 'code'",
  },
  {
    table: 'challenges',
    column: 'kind',
    ddl: "ALTER TABLE challenges ADD COLUMN kind TEXT NOT NULL DEFAULT 'code'",
  },
  {
    table: 'challenges',
    column: 'puzzle',
    ddl: 'ALTER TABLE challenges ADD COLUMN puzzle TEXT',
  },
];
