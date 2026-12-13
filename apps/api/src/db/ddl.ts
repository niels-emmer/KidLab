/**
 * Idempotent schema bootstrap. We use explicit CREATE TABLE IF NOT EXISTS DDL
 * (rather than a generated migration folder) so a fresh container self-heals on
 * boot and re-running is always safe. The Drizzle schema in schema.ts is the
 * single source of truth for query shapes; these statements must stay in sync.
 */
export const DDL = `
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  email TEXT,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('kid','parent')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  password_changed_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS accounts_username_idx ON accounts(username);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('explorer','builder')),
  daily_ai_limit INTEGER NOT NULL DEFAULT 50,
  is_preview INTEGER NOT NULL DEFAULT 0,
  -- P4: has this profile seen the one-time "you're already a <status>" card?
  road_summary_seen INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_account_idx ON sessions(account_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS invites (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('explorer','builder')),
  email TEXT,
  profile_id TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  used_by TEXT,
  revoked_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS invites_code_idx ON invites(code_hash);

CREATE TABLE IF NOT EXISTS password_resets (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS password_resets_token_idx ON password_resets(token_hash);
CREATE INDEX IF NOT EXISTS password_resets_account_idx ON password_resets(account_id);

CREATE TABLE IF NOT EXISTS login_attempts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  ip TEXT NOT NULL,
  success INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_attempts_user_ip_idx ON login_attempts(username, ip, at);

CREATE TABLE IF NOT EXISTS progress (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('challenge','lesson')),
  slug TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS progress_profile_kind_slug_idx ON progress(profile_id, kind, slug);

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
  challenge_slugs TEXT NOT NULL DEFAULT '[]',
  make_template_id TEXT,
  alternative_template_ids TEXT NOT NULL DEFAULT '[]',
  -- Road to Coding (2.0). Additive; a 1.6 install gains these via COLUMN_MIGRATIONS.
  chapter_slug TEXT,
  chapter_position INTEGER,
  required_challenge_slugs TEXT NOT NULL DEFAULT '[]',
  hero_art TEXT,
  -- KidLab 2.1 "A closer look" block. Additive; a 1.6 install gains it via
  -- COLUMN_MIGRATIONS and the seed revision fills it from data/lesson-concepts.ts.
  concept TEXT,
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
  make_template_id TEXT,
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
  source_kind TEXT NOT NULL DEFAULT 'template'
    CHECK (source_kind IN ('lesson','challenge','template')),
  source_slug TEXT,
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
  -- 'mentor' for the drawer, 'lesson' for "Ask about this lesson". mode keeps
  -- the existing mentor modes (explain|debug|hint|challenge) and is 'lesson'
  -- for lesson questions, so the old log contract keeps working.
  kind TEXT NOT NULL DEFAULT 'mentor',
  provider TEXT NOT NULL,
  code TEXT NOT NULL,
  question TEXT,
  lesson_slug TEXT,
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

-- Gamification. Points are awarded only by the server (lib/gamification.ts),
-- never accepted from a client. Kind deliberately has no 'champion' row: the
-- weekly bonus is derived from weekly_champions so a closed week's score is
-- never rewritten.
CREATE TABLE IF NOT EXISTS activity_events (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('lesson','challenge','project','version','agent_test','streak','lesson_mastered','chapter','road')),
  slug TEXT NOT NULL,
  points INTEGER NOT NULL,
  meta TEXT,
  created_at INTEGER NOT NULL
);
-- One award per (profile, kind, slug). Repeatable kinds encode their own
-- uniqueness in the slug: version -> "<projectId>:<epoch-ms>",
-- agent_test -> "<projectId>:<YYYY-MM-DD>", streak -> "<YYYY-MM-DD>".
CREATE UNIQUE INDEX IF NOT EXISTS activity_events_unique_idx
  ON activity_events(profile_id, kind, slug);
CREATE INDEX IF NOT EXISTS activity_events_profile_time_idx
  ON activity_events(profile_id, created_at);
CREATE INDEX IF NOT EXISTS activity_events_time_idx ON activity_events(created_at);

CREATE TABLE IF NOT EXISTS weekly_champions (
  week_start TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  points INTEGER NOT NULL,
  awarded_at INTEGER NOT NULL
);

-- P5 certificates. The payload is an immutable snapshot of what was awarded, so a
-- later profile rename or chapter edit never rewrites an issued certificate.
CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('chapter','final')),
  chapter_slug TEXT,
  serial TEXT NOT NULL,
  child_name TEXT NOT NULL,
  status_id TEXT NOT NULL,
  status_name TEXT NOT NULL,
  payload TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  seen_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS certificates_once_idx
  ON certificates(profile_id, kind, IFNULL(chapter_slug, ''));
CREATE UNIQUE INDEX IF NOT EXISTS certificates_serial_idx ON certificates(serial);
CREATE INDEX IF NOT EXISTS certificates_profile_idx ON certificates(profile_id, issued_at);
`;

/**
 * DDL that depends on columns added by COLUMN_MIGRATIONS. Runs after them.
 * The partial index keeps the account↔profile link 1:1 while allowing every
 * legacy profile to sit at `account_id IS NULL` until it is claimed.
 */
export const POST_MIGRATION_DDL = `
CREATE UNIQUE INDEX IF NOT EXISTS profiles_account_idx
  ON profiles(account_id) WHERE account_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_email_idx
  ON accounts(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS mentor_logs_lesson_idx
  ON mentor_logs(profile_id, lesson_slug);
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
  {
    table: 'lessons',
    column: 'challenge_slugs',
    ddl: "ALTER TABLE lessons ADD COLUMN challenge_slugs TEXT NOT NULL DEFAULT '[]'",
  },
  {
    table: 'profiles',
    column: 'account_id',
    ddl: 'ALTER TABLE profiles ADD COLUMN account_id TEXT',
  },
  {
    table: 'profiles',
    column: 'is_preview',
    ddl: 'ALTER TABLE profiles ADD COLUMN is_preview INTEGER NOT NULL DEFAULT 0',
  },
  {
    table: 'profiles',
    column: 'road_summary_seen',
    ddl: 'ALTER TABLE profiles ADD COLUMN road_summary_seen INTEGER NOT NULL DEFAULT 0',
  },
  {
    table: 'lessons',
    column: 'make_template_id',
    ddl: 'ALTER TABLE lessons ADD COLUMN make_template_id TEXT',
  },
  {
    table: 'lessons',
    column: 'alternative_template_ids',
    ddl: "ALTER TABLE lessons ADD COLUMN alternative_template_ids TEXT NOT NULL DEFAULT '[]'",
  },
  {
    table: 'challenges',
    column: 'make_template_id',
    ddl: 'ALTER TABLE challenges ADD COLUMN make_template_id TEXT',
  },
  {
    table: 'projects',
    column: 'source_kind',
    // Existing rows are gallery projects; the backfill fills source_slug.
    ddl: "ALTER TABLE projects ADD COLUMN source_kind TEXT NOT NULL DEFAULT 'template' CHECK (source_kind IN ('lesson','challenge','template'))",
  },
  {
    table: 'projects',
    column: 'source_slug',
    ddl: 'ALTER TABLE projects ADD COLUMN source_slug TEXT',
  },
  // Road to Coding (2.0) — additive lesson grouping. A 1.6 database gains these
  // empty columns; the seed revision fills them from data/road.ts.
  {
    table: 'lessons',
    column: 'chapter_slug',
    ddl: 'ALTER TABLE lessons ADD COLUMN chapter_slug TEXT',
  },
  {
    table: 'lessons',
    column: 'chapter_position',
    ddl: 'ALTER TABLE lessons ADD COLUMN chapter_position INTEGER',
  },
  {
    table: 'lessons',
    column: 'required_challenge_slugs',
    ddl: "ALTER TABLE lessons ADD COLUMN required_challenge_slugs TEXT NOT NULL DEFAULT '[]'",
  },
  {
    table: 'lessons',
    column: 'hero_art',
    ddl: 'ALTER TABLE lessons ADD COLUMN hero_art TEXT',
  },
  // KidLab 2.1: the "A closer look" concept block on every lesson.
  {
    table: 'lessons',
    column: 'concept',
    ddl: 'ALTER TABLE lessons ADD COLUMN concept TEXT',
  },
  // Lesson Q&A (P3): keep `mode` for the existing mentor modes, add a `kind`
  // discriminator and the lesson slug. Existing rows become kind='mentor'.
  {
    table: 'mentor_logs',
    column: 'kind',
    ddl: "ALTER TABLE mentor_logs ADD COLUMN kind TEXT NOT NULL DEFAULT 'mentor'",
  },
  {
    table: 'mentor_logs',
    column: 'lesson_slug',
    ddl: 'ALTER TABLE mentor_logs ADD COLUMN lesson_slug TEXT',
  },
];
