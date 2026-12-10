import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  avatar: text('avatar').notNull(),
  tier: text('tier', { enum: ['explorer', 'builder'] }).notNull(),
  dailyAiLimit: integer('daily_ai_limit').notNull().default(50),
  createdAt: integer('created_at').notNull(),
});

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
    kind: text('kind', { enum: ['code', 'ruleworld', 'choice'] }).notNull().default('code'),
    puzzle: text('puzzle', { mode: 'json' }),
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
    mode: text('mode').notNull(),
    provider: text('provider').notNull(),
    code: text('code', { mode: 'json' }).notNull(),
    question: text('question'),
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

export type Profile = typeof profiles.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type Challenge = typeof challenges.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type ProjectVersion = typeof projectVersions.$inferSelect;
export type MentorLog = typeof mentorLogs.$inferSelect;
export type AiUsage = typeof aiUsage.$inferSelect;
export type Setting = typeof settings.$inferSelect;
