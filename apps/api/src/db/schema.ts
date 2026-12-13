import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

export const accounts = sqliteTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull(),
    email: text('email'),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: text('password_salt').notNull(),
    role: text('role', { enum: ['kid', 'parent'] }).notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    passwordChangedAt: integer('password_changed_at').notNull(),
  },
  (t) => ({
    usernameIdx: uniqueIndex('accounts_username_idx').on(t.username),
  }),
);

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  accountId: text('account_id'),
  name: text('name').notNull(),
  avatar: text('avatar').notNull(),
  tier: text('tier', { enum: ['explorer', 'builder'] }).notNull(),
  dailyAiLimit: integer('daily_ai_limit').notNull().default(50),
  /** Hidden profiles used by the parent's "view as" preview; never listed. */
  isPreview: integer('is_preview', { mode: 'boolean' }).notNull().default(false),
  /** P4: whether this profile has dismissed the one-time status summary. */
  roadSummarySeen: integer('road_summary_seen', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
});

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    createdAt: integer('created_at').notNull(),
    lastSeenAt: integer('last_seen_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (t) => ({
    accountIdx: index('sessions_account_idx').on(t.accountId),
    expiresIdx: index('sessions_expires_idx').on(t.expiresAt),
  }),
);

export const invites = sqliteTable(
  'invites',
  {
    id: text('id').primaryKey(),
    codeHash: text('code_hash').notNull(),
    name: text('name').notNull(),
    avatar: text('avatar').notNull(),
    tier: text('tier', { enum: ['explorer', 'builder'] }).notNull(),
    email: text('email'),
    profileId: text('profile_id'),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
    usedAt: integer('used_at'),
    usedBy: text('used_by'),
    revokedAt: integer('revoked_at'),
  },
  (t) => ({
    codeIdx: uniqueIndex('invites_code_idx').on(t.codeHash),
  }),
);

export const passwordResets = sqliteTable(
  'password_resets',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
    usedAt: integer('used_at'),
  },
  (t) => ({
    tokenIdx: uniqueIndex('password_resets_token_idx').on(t.tokenHash),
    accountIdx: index('password_resets_account_idx').on(t.accountId),
  }),
);

export const loginAttempts = sqliteTable(
  'login_attempts',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull(),
    ip: text('ip').notNull(),
    success: integer('success').notNull(),
    at: integer('at').notNull(),
  },
  (t) => ({
    userIpIdx: index('login_attempts_user_ip_idx').on(t.username, t.ip, t.at),
  }),
);

export const progress = sqliteTable(
  'progress',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id').notNull(),
    kind: text('kind', { enum: ['challenge', 'lesson'] }).notNull(),
    slug: text('slug').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    uniq: uniqueIndex('progress_profile_kind_slug_idx').on(t.profileId, t.kind, t.slug),
  }),
);

export const lessons = sqliteTable(
  'lessons',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    tier: text('tier', { enum: ['explorer', 'builder', 'both'] }).notNull(),
    ord: integer('ord').notNull().default(0),
    contentMd: text('content_md').notNull(),
    diagram: text('diagram', { mode: 'json' }),
    videoUrl: text('video_url'),
    videoPath: text('video_path'),
    starter: text('starter', { mode: 'json' }).notNull(),
    kind: text('kind', { enum: ['code', 'unplugged'] }).notNull().default('code'),
    /** Challenge slugs that continue this lesson; first is the primary mission. */
    challengeSlugs: text('challenge_slugs', { mode: 'json' }).$type<string[]>().notNull().default([]),
    /** The lesson's one primary Make: a gallery template id, or 'starter'. */
    makeTemplateId: text('make_template_id'),
    /** Extra "another way" Make projects, in display order. */
    alternativeTemplateIds: text('alternative_template_ids', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default([]),
    /** Road to Coding (2.0): the chapter this lesson belongs to. */
    chapterSlug: text('chapter_slug'),
    /** 1-based position inside its chapter. */
    chapterPosition: integer('chapter_position'),
    /** Challenges that must pass before the lesson counts as mastered. */
    requiredChallengeSlugs: text('required_challenge_slugs', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default([]),
    /** Art registry key; null means "fall back to a poster" (P2 fills it). */
    heroArt: text('hero_art'),
    /** KidLab 2.1: the "A closer look" concept paragraph + examples table. */
    concept: text('concept', { mode: 'json' }).$type<{
      intro: string;
      headers: string[];
      rows: string[][];
    } | null>(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    slugIdx: uniqueIndex('lessons_slug_idx').on(t.slug),
    ordIdx: index('lessons_ord_idx').on(t.ord),
  }),
);

export const challenges = sqliteTable(
  'challenges',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    tier: text('tier', { enum: ['explorer', 'builder', 'both'] }).notNull(),
    ord: integer('ord').notNull().default(0),
    instructionsMd: text('instructions_md').notNull(),
    starterFiles: text('starter_files', { mode: 'json' }).notNull(),
    hints: text('hints', { mode: 'json' }).notNull(),
    checks: text('checks', { mode: 'json' }).notNull(),
    kind: text('kind', {
      enum: ['code', 'ruleworld', 'choice', 'turtle', 'builder', 'sequence', 'htmllab'],
    })
      .notNull()
      .default('code'),
    puzzle: text('puzzle', { mode: 'json' }),
    /** Overrides the kind default from lib/flow: a gallery template id or 'starter'. */
    makeTemplateId: text('make_template_id'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    slugIdx: uniqueIndex('challenges_slug_idx').on(t.slug),
    ordIdx: index('challenges_ord_idx').on(t.ord),
  }),
);

export const projects = sqliteTable(
  'projects',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id').notNull(),
    title: text('title').notNull(),
    template: text('template').notNull(),
    files: text('files', { mode: 'json' }).notNull(),
    /** Where the project came from: a lesson, a challenge, or the gallery. */
    sourceKind: text('source_kind', { enum: ['lesson', 'challenge', 'template'] })
      .notNull()
      .default('template'),
    /** The lesson/challenge slug, or the gallery template id. */
    sourceSlug: text('source_slug'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => ({
    profileIdx: index('projects_profile_idx').on(t.profileId),
  }),
);

export const projectVersions = sqliteTable(
  'project_versions',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    label: text('label').notNull(),
    files: text('files', { mode: 'json' }).notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    projectIdx: index('project_versions_project_idx').on(t.projectId),
  }),
);

export const mentorLogs = sqliteTable(
  'mentor_logs',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id').notNull(),
    /** Existing mentor mode (explain|debug|hint|challenge) or 'lesson'. */
    mode: text('mode').notNull(),
    /** Discriminator: 'mentor' for the drawer, 'lesson' for the lesson Q&A. */
    kind: text('kind', { enum: ['mentor', 'lesson'] }).notNull().default('mentor'),
    provider: text('provider').notNull(),
    code: text('code', { mode: 'json' }).notNull(),
    question: text('question'),
    lessonSlug: text('lesson_slug'),
    reply: text('reply').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    profileIdx: index('mentor_logs_profile_idx').on(t.profileId),
  }),
);

export const aiUsage = sqliteTable(
  'ai_usage',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id').notNull(),
    day: text('day').notNull(),
    count: integer('count').notNull().default(0),
  },
  (t) => ({
    uniq: uniqueIndex('ai_usage_profile_day_idx').on(t.profileId, t.day),
  }),
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull(),
});

export type ActivityKind =
  | 'lesson'
  | 'challenge'
  | 'project'
  | 'version'
  | 'agent_test'
  | 'streak'
  | 'lesson_mastered'
  | 'chapter'
  | 'road';

export const activityEvents = sqliteTable(
  'activity_events',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id').notNull(),
    kind: text('kind', {
      enum: [
        'lesson',
        'challenge',
        'project',
        'version',
        'agent_test',
        'streak',
        'lesson_mastered',
        'chapter',
        'road',
      ],
    }).notNull(),
    slug: text('slug').notNull(),
    points: integer('points').notNull(),
    meta: text('meta', { mode: 'json' }),
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    uniq: uniqueIndex('activity_events_unique_idx').on(t.profileId, t.kind, t.slug),
    profileTimeIdx: index('activity_events_profile_time_idx').on(t.profileId, t.createdAt),
    timeIdx: index('activity_events_time_idx').on(t.createdAt),
  }),
);

export const weeklyChampions = sqliteTable('weekly_champions', {
  weekStart: text('week_start').primaryKey(),
  profileId: text('profile_id').notNull(),
  points: integer('points').notNull(),
  awardedAt: integer('awarded_at').notNull(),
});

export const certificates = sqliteTable('certificates', {
  id: text('id').primaryKey(),
  profileId: text('profile_id').notNull(),
  kind: text('kind', { enum: ['chapter', 'final'] }).notNull(),
  chapterSlug: text('chapter_slug'),
  serial: text('serial').notNull(),
  childName: text('child_name').notNull(),
  statusId: text('status_id').notNull(),
  statusName: text('status_name').notNull(),
  /** Immutable snapshot: chapter(s), status, lesson count, titles at issue. */
  payload: text('payload', { mode: 'json' }).notNull(),
  issuedAt: integer('issued_at').notNull(),
  seenAt: integer('seen_at'),
});

export type Account = typeof accounts.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Invite = typeof invites.$inferSelect;
export type PasswordReset = typeof passwordResets.$inferSelect;
export type ProgressRow = typeof progress.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type Challenge = typeof challenges.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type ProjectVersion = typeof projectVersions.$inferSelect;
export type MentorLog = typeof mentorLogs.$inferSelect;
export type AiUsage = typeof aiUsage.$inferSelect;
export type Setting = typeof settings.$inferSelect;
export type ActivityEvent = typeof activityEvents.$inferSelect;
export type WeeklyChampion = typeof weeklyChampions.$inferSelect;
export type Certificate = typeof certificates.$inferSelect;
