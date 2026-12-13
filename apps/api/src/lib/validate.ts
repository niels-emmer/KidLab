import { z } from 'zod';

/** Maximum accepted size of `files.state`, measured as UTF-8 JSON bytes. */
export const MAX_STATE_BYTES = 64 * 1024;

/**
 * Sandbox state is arbitrary JSON, but it is untrusted input from a sandboxed
 * iframe and is stored in `projects.files`. Keep the shape a plain object and
 * cap the serialized size so one project can never bloat a row or a response.
 */
const stateSchema = z
  .record(z.string(), z.unknown())
  .refine(
    (value) => {
      try {
        return Buffer.byteLength(JSON.stringify(value), 'utf8') <= MAX_STATE_BYTES;
      } catch {
        return false;
      }
    },
    { message: `state must be at most ${MAX_STATE_BYTES} bytes of JSON` },
  );

export const filesSchema = z.object({
  html: z.string().default(''),
  css: z.string().default(''),
  js: z.string().default(''),
  /** Optional sandbox model; absent on old projects and non-sandbox templates. */
  state: stateSchema.optional(),
});

export const tierSchema = z.enum(['explorer', 'builder']);
export const lessonTierSchema = z.enum(['explorer', 'builder', 'both']);

/**
 * The web client sends console output as one newline-joined string, while the
 * contract (and other clients) send a list of lines. Accept both and normalise
 * to lines so downstream mentor/agent code only ever sees `string[]`.
 */
export const consoleLinesSchema = z
  .union([z.array(z.string()).max(500), z.string().max(200_000)])
  .optional()
  .transform((v) => (Array.isArray(v) ? v : v === undefined ? undefined : v.split('\n')));

export const createProfileSchema = z.object({
  name: z.string().min(1).max(60),
  avatar: z.string().min(1).max(16),
  tier: tierSchema,
  dailyAiLimit: z.number().int().min(0).max(100000).optional(),
});

export const patchProfileSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  avatar: z.string().min(1).max(16).optional(),
  tier: tierSchema.optional(),
  dailyAiLimit: z.number().int().min(0).max(100000).optional(),
});

export const createProjectSchema = z.object({
  profileId: z.string().min(1),
  title: z.string().min(1).max(120),
  template: z.string().min(1).max(60),
  files: filesSchema,
  /** Where the project came from; defaults to the gallery. */
  sourceKind: z.enum(['lesson', 'challenge', 'template']).optional(),
  /** Lesson/challenge slug, or the gallery template id. Checked in the route. */
  sourceSlug: z.string().min(1).max(120).nullable().optional(),
});

export const updateProjectSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  files: filesSchema.optional(),
});

export const projectVersionSchema = z.object({
  label: z.string().max(120).optional(),
});

/** KidLab 2.1 "A closer look" block: a paragraph plus a small examples table. */
const lessonConceptSchema = z
  .object({
    intro: z.string().min(1).max(600),
    headers: z.array(z.string().min(1).max(40)).min(2).max(3),
    rows: z.array(z.array(z.string().min(1).max(120)).min(2).max(3)).min(3).max(4),
  })
  .superRefine((concept, ctx) => {
    concept.rows.forEach((row, index) => {
      if (row.length !== concept.headers.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', index],
          message: `row ${index + 1} must have ${concept.headers.length} cells`,
        });
      }
    });
  });

export const lessonBodySchema = z.object({
  slug: z.string().min(1).max(120),
  kind: z.enum(['code', 'unplugged']).optional(),
  title: z.string().min(1).max(160),
  // No `.default()` on the optional fields: `lessonUpdateSchema` is derived with
  // `.partial()`, and a default survives that, so a PATCH-style PUT would arrive
  // carrying `summary: ''` / `contentMd: ''` / `tier: 'both'` and wipe the row.
  // The create route applies its own fallbacks with `??`.
  summary: z.string().max(400).optional(),
  tier: lessonTierSchema.optional(),
  order: z.number().int().optional(),
  ord: z.number().int().optional(),
  contentMd: z.string().optional(),
  diagram: z.any().optional().nullable(),
  videoUrl: z.string().nullable().optional(),
  videoPath: z.string().nullable().optional(),
  starter: z
    .object({ title: z.string().default('Starter'), files: filesSchema })
    .optional(),
  /** Challenge slugs that continue this lesson; existence is checked in the route. */
  challengeSlugs: z.array(z.string().min(1).max(120)).max(20).optional(),
  /**
   * The lesson's one primary Make: a gallery template id or the 'starter' sentinel.
   * Template ids are resolved client-side, so only the shape is checked here.
   */
  makeTemplateId: z.string().min(1).max(60).nullable().optional(),
  /** Extra "another way" Make projects, in display order. */
  alternativeTemplateIds: z.array(z.string().min(1).max(60)).max(4).optional(),
  /** "A closer look" concept block (recommended on every lesson, optional for parent-authored ones). */
  concept: lessonConceptSchema.optional().nullable(),
});

export const lessonUpdateSchema = lessonBodySchema.partial();

/** Recursive turtle command block. `body` holds the commands inside a repeat. */
const turtleCommandSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.object({ op: z.literal('forward'), steps: z.number().int().min(0).max(200) }),
    z.object({ op: z.literal('turn'), dir: z.enum(['left', 'right']) }),
    z.object({
      op: z.literal('repeat'),
      times: z.number().int().min(0).max(50),
      body: z.array(turtleCommandSchema).max(60),
    }),
  ]),
);

const builderRuleSchema = z.object({
  atoms: z.array(z.string().max(80)).max(4).optional(),
  joiner: z.enum(['and', 'or']).optional(),
  action: z.string().max(80).optional(),
});

/**
 * A submitted HTML box tree. `.strict()` is deliberate: an unknown field such
 * as `onclick` or `attrs` must be a validation error, not silently dropped.
 */
const htmlLabNodeSchema: z.ZodType<unknown> = z.lazy(() =>
  z
    .object({
      id: z.string().max(80).optional(),
      tag: z.string().max(20),
      text: z.string().max(300).optional(),
      src: z.string().max(4096).optional(),
      style: z
        .object({
          background: z.string().max(20).optional(),
          size: z.string().max(20).optional(),
        })
        .strict()
        .optional(),
      children: z.array(htmlLabNodeSchema).max(40).optional(),
    })
    .strict(),
);

const htmlLabTreeSchema = z.array(htmlLabNodeSchema).max(40);

export const checkSubmissionSchema = z.object({
  files: filesSchema.default({ html: '', css: '', js: '' }),
  /** Rule-world / choice / turtle / builder / sequence submit a decision instead of files. */
  puzzle: z
    .object({
      ruleIds: z.array(z.string().max(80)).max(20).optional(),
      ticks: z.number().int().min(1).max(12).optional(),
      choiceId: z.string().max(80).optional(),
    })
    .optional(),
  // Top-level fields for the no-typing puzzle kinds.
  choiceId: z.string().max(80).optional(),
  ruleIds: z.array(z.string().max(80)).max(20).optional(),
  ticks: z.number().int().min(1).max(12).optional(),
  commands: z.array(turtleCommandSchema).max(200).optional(),
  objects: z.record(z.string(), z.string().max(80)).optional(),
  rule: builderRuleSchema.optional(),
  order: z.array(z.string().max(80)).max(50).optional(),
  tree: htmlLabTreeSchema.optional(),
});

export const simulateSchema = z.object({
  ruleIds: z.array(z.string().max(80)).max(20).default([]),
  ticks: z.number().int().min(1).max(12).optional(),
  commands: z.array(turtleCommandSchema).max(200).optional(),
  objects: z.record(z.string(), z.string().max(80)).optional(),
  rule: builderRuleSchema.optional(),
  order: z.array(z.string().max(80)).max(50).optional(),
  tree: htmlLabTreeSchema.optional(),
});

export const runSchema = z.object({
  language: z.enum(['javascript', 'python']),
  code: z.string().max(200_000),
  stdin: z.string().max(100_000).optional(),
});

export const mentorSchema = z.object({
  profileId: z.string().min(1),
  mode: z.enum(['explain', 'debug', 'hint', 'challenge']),
  message: z.string().max(4000).optional(),
  // The mentor route stores `code` verbatim in `mentor_logs` and returns it from
  // GET /mentor/logs, so the sandbox model must never ride along: it is not source
  // the mentor needs, and it would bloat the log row and the parent AI-log page.
  code: filesSchema.omit({ state: true }),
  consoleOutput: consoleLinesSchema,
  lessonSlug: z.string().max(120).optional(),
});

export const agentSchema = z.object({
  profileId: z.string().min(1),
  stage: z.enum(['plan', 'diff', 'test']),
  spec: z.string().max(8000).optional(),
  code: filesSchema.optional(),
  approvedDiffIds: z.array(z.string()).max(50).optional(),
  consoleOutput: consoleLinesSchema,
  /** Optional owning project, used to cap the daily test-pass award per project. */
  projectId: z.string().max(120).optional(),
});

export const parentLoginSchema = z.object({
  pin: z.string().min(1).max(200),
});

const optionalText = (max: number) =>
  z
    .union([z.string().max(max), z.null()])
    .optional()
    .transform((value) => (value === undefined ? undefined : value));

export const runtimeSettingsSchema = z.object({
  llm: z
    .object({
      provider: optionalText(40),
      baseUrl: optionalText(300),
      apiKey: optionalText(500),
      model: optionalText(120),
    })
    .optional(),
  smtp: z
    .object({
      host: optionalText(255),
      port: z.union([z.number().int().min(1).max(65535), z.null()]).optional(),
      secure: z.union([z.boolean(), z.null()]).optional(),
      user: optionalText(255),
      pass: optionalText(500),
      from: optionalText(255),
    })
    .optional(),
  appUrl: optionalText(300),
  network: z
    .object({
      trustProxy: z.union([z.enum(['off', 'socket', '1', '2']), z.null()]).optional(),
    })
    .optional(),
  session: z
    .object({
      ttlDays: z.union([z.number().int().min(1).max(365), z.null()]).optional(),
      cookieSecure: z.union([z.enum(['auto', 'on', 'off']), z.null()]).optional(),
    })
    .optional(),
  seed: z
    .object({
      demoProfiles: z.union([z.boolean(), z.null()]).optional(),
    })
    .optional(),
  sandbox: z
    .object({
      timeoutMs: z.union([z.number().int().min(500).max(30000), z.null()]).optional(),
      maxMemoryMb: z.union([z.number().int().min(16).max(1024), z.null()]).optional(),
    })
    .optional(),
  rateLimit: z
    .object({
      runMax: z.union([z.number().int().min(1).max(10000), z.null()]).optional(),
      mentorMax: z.union([z.number().int().min(1).max(10000), z.null()]).optional(),
    })
    .optional(),
});

export const parentSettingsSchema = z.object({
  dailyAiLimitDefault: z.number().int().min(0).max(100000).optional(),
  leaderboardEnabled: z.boolean().optional(),
  /** Per-lesson lifetime cap for "Ask about this lesson"; the UI allows 3..10. */
  lessonQuestionsPerLesson: z.number().int().min(3).max(10).optional(),
  runtime: runtimeSettingsSchema.optional(),
});

export const previewTierSchema = z.object({
  tier: tierSchema,
});

export const testEmailSchema = z.object({
  to: z.string().trim().email('Enter a valid email').max(200),
});

// --- Accounts / auth -------------------------------------------------------

/** 3–20 chars, starts alphanumeric, lowercase-normalised. */
export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Use at least 3 characters')
  .max(20, 'Use at most 20 characters')
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, 'Use letters, numbers, dashes, or underscores')
  .transform((v) => v.toLowerCase());

export const passwordValueSchema = z.string().min(1, 'Choose a password').max(200);

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(200),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: passwordValueSchema,
});

export const passwordCheckSchema = z.object({
  password: z.string().max(200).default(''),
  username: z.string().max(64).optional(),
  name: z.string().max(60).optional(),
  email: z.string().max(200).optional(),
});

export const passwordResetRequestSchema = z.object({
  username: z.string().trim().min(1).max(64),
});

export const passwordResetSchema = z.object({
  token: z.string().min(10).max(400),
  newPassword: passwordValueSchema,
});

// --- First-run setup / legacy migration ------------------------------------

export const setupSchema = z.object({
  parentPassword: passwordValueSchema,
});

/** Upgrade a legacy PIN install: prove the old PIN once, set a real password. */
export const migrateSchema = z.object({
  pin: z.string().min(1).max(200),
  parentPassword: passwordValueSchema,
});

// --- Invites ---------------------------------------------------------------

const optionalEmail = z.union([z.string().trim().email('Enter a valid email').max(200), z.literal('')]).optional();

export const inviteCreateSchema = z.object({
  name: z.string().trim().min(1, 'Give each child a name').max(24),
  avatar: z.string().min(1).max(8),
  tier: tierSchema,
  email: optionalEmail,
});

export const inviteAcceptSchema = z.object({
  username: usernameSchema,
  password: passwordValueSchema,
});

// --- Progress --------------------------------------------------------------

export const progressSchema = z.object({
  kind: z.enum(['challenge', 'lesson']),
  slug: z.string().min(1).max(160),
});

export const progressImportSchema = z.object({
  challenges: z.array(z.string().min(1).max(160)).max(500).optional().default([]),
  lessons: z.array(z.string().min(1).max(160)).max(500).optional().default([]),
});
