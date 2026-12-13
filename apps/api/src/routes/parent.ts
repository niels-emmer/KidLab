import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { env } from '../env';
import { badRequest, fail, notFound, requireParentSession, toIso, zodMessage } from '../lib/http';
import {
  parentSettingsSchema,
  previewTierSchema,
  testEmailSchema,
} from '../lib/validate';
import { defaultDailyLimit, getUsageCount, setSetting } from '../lib/store';
import { getLeaderboardEnabled, setLeaderboardEnabled } from '../lib/gamification';
import {
  findAccountById,
  profileForAccountId,
  setAccountPassword,
} from '../lib/accounts';
import { firstPasswordProblem, makeInviteCode, normalizeInviteCode, passwordOk, sha256 } from '../lib/password';
import { clearPreviewCookie, deleteAccountSessions, setPreviewCookie } from '../lib/session';
import { INVITE_TTL_MS } from './invites';
import { toProfile } from './profiles';
import { sendMail } from '../lib/mailer';
import { previewProfile } from '../lib/preview';
import {
  getOverrides,
  mailerConfigured,
  mergeOverrides,
  runtimeStatus,
  saveOverrides,
  type RuntimePatch,
} from '../lib/runtime';
import { buildFamilyStats } from '../lib/stats';
import {
  getLessonQuestionsPerLesson,
  LESSON_QUESTIONS_DAILY,
  LESSON_QUESTIONS_SETTING,
} from '../lib/lessonQuestions';

/** Accept http(s) URLs only; blank means "disabled" for optional URL fields. */
function normalizeHttpUrl(value: string): string | null {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:' ? trimmed : null;
  } catch {
    return null;
  }
}

export async function parentRoutes(app: FastifyInstance): Promise<void> {
  app.get('/parent/settings', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const db = getDb();
    const runtime = runtimeStatus();
    return {
      llmConfigured: runtime.llm.configured,
      llmModel: runtime.llm.model || null,
      dailyAiLimitDefault: defaultDailyLimit(db),
      smtpConfigured: runtime.email.configured,
      appUrlConfigured: runtime.links.configured,
      leaderboardEnabled: getLeaderboardEnabled(db),
      lessonQuestionsPerLesson: getLessonQuestionsPerLesson(db),
      lessonQuestionsDaily: LESSON_QUESTIONS_DAILY,
      version: env.version,
      runtime,
    };
  });

  app.put('/parent/settings', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const parsed = parentSettingsSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    if (parsed.data.dailyAiLimitDefault !== undefined) {
      setSetting(db, 'daily_ai_limit_default', { value: parsed.data.dailyAiLimitDefault });
    }
    if (parsed.data.leaderboardEnabled !== undefined) {
      setLeaderboardEnabled(db, parsed.data.leaderboardEnabled);
    }
    if (parsed.data.lessonQuestionsPerLesson !== undefined) {
      setSetting(db, LESSON_QUESTIONS_SETTING, { value: parsed.data.lessonQuestionsPerLesson });
    }
    const patch = parsed.data.runtime;
    if (patch) {
      if (patch.appUrl !== undefined && patch.appUrl !== null) {
        const normalized = normalizeHttpUrl(patch.appUrl);
        if (normalized === null) {
          return badRequest(reply, 'The public link must start with http:// or https://');
        }
        patch.appUrl = normalized;
      }
      if (patch.llm?.baseUrl !== undefined && patch.llm.baseUrl !== null) {
        const normalized = normalizeHttpUrl(patch.llm.baseUrl);
        if (normalized === null) {
          return badRequest(reply, 'The AI base URL must start with http:// or https://');
        }
        patch.llm.baseUrl = normalized;
      }
      // Trim the friendly fields, never the secrets.
      if (patch.llm?.provider != null) patch.llm.provider = patch.llm.provider.trim();
      if (patch.llm?.model != null) patch.llm.model = patch.llm.model.trim();
      if (patch.smtp?.host != null) patch.smtp.host = patch.smtp.host.trim();
      if (patch.smtp?.user != null) patch.smtp.user = patch.smtp.user.trim();
      if (patch.smtp?.from != null) patch.smtp.from = patch.smtp.from.trim();
      saveOverrides(mergeOverrides(getOverrides(db), patch as RuntimePatch), db);
    }
    return { ok: true };
  });

  /** Send a one-off message so the operator can verify SMTP from the same modal. */
  app.post(
    '/parent/settings/test-email',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const session = requireParentSession(req, reply);
      if (!session) return;
      const parsed = testEmailSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
      if (!mailerConfigured()) {
        return fail(reply, 400, 'smtp_disabled', 'Set up email first, then send a test message');
      }
      const sent = await sendMail({
        to: parsed.data.to,
        subject: 'KidLab email test',
        text: 'This is a test message from your KidLab server. Email is working.',
        html: '<p>This is a test message from your KidLab server. <strong>Email is working.</strong></p>',
      });
      if (!sent) {
        return fail(reply, 502, 'send_failed', 'The mail server did not accept the message');
      }
      return { ok: true };
    },
  );

  /** Family usage statistics and leaderboard highlights for the Stats tab. */
  app.get('/parent/stats', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    return buildFamilyStats();
  });

  /** Start "view as Explorer/Builder": hides no data, adds a marker cookie. */
  app.post('/parent/preview', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const parsed = previewTierSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const profile = previewProfile(parsed.data.tier);
    setPreviewCookie(reply, parsed.data.tier);
    return {
      ok: true,
      tier: parsed.data.tier,
      profile: toProfile(profile, getUsageCount(profile.id)),
    };
  });

  app.delete('/parent/preview', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    clearPreviewCookie(reply);
    return { ok: true };
  });

  /** Set a kid's password directly — the fallback when a kid has no email. */
  app.post('/parent/accounts/:id/password', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const body = req.body as { newPassword?: unknown };
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    if (!newPassword) return badRequest(reply, 'Choose a password');

    const account = findAccountById(id);
    if (!account) return notFound(reply, 'Account not found');
    if (account.role !== 'kid') {
      return fail(reply, 400, 'not_a_kid', 'Use the password change flow for the parent account');
    }
    const profile = profileForAccountId(account.id);
    const ctx = { username: account.username, name: profile?.name, email: account.email ?? undefined };
    if (!passwordOk(newPassword, ctx)) {
      const problem = firstPasswordProblem(newPassword, ctx);
      return fail(reply, 400, 'weak_password', problem?.message ?? 'Choose a stronger password');
    }
    setAccountPassword(account.id, newPassword);
    deleteAccountSessions(account.id);
    return { ok: true };
  });

  /** (Re)create a claim invite for an existing passwordless profile. */
  app.post('/parent/profiles/:id/claim', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const db = getDb();
    const profile = db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).all()[0];
    if (!profile) return notFound(reply, 'Profile not found');
    if (profile.accountId) return fail(reply, 409, 'already_claimed', 'This learner already has a login');
    if (profile.isPreview) {
      return fail(reply, 400, 'preview_profile', 'Preview profiles cannot be claimed');
    }

    const code = makeInviteCode();
    const now = Date.now();
    db.insert(schema.invites)
      .values({
        id: 'inv_' + randomUUID(),
        codeHash: sha256(normalizeInviteCode(code)),
        name: profile.name,
        avatar: profile.avatar,
        tier: profile.tier,
        email: null,
        profileId: profile.id,
        createdBy: session.account.id,
        createdAt: now,
        expiresAt: now + INVITE_TTL_MS,
        usedAt: null,
        usedBy: null,
        revokedAt: null,
      })
      .run();
    return { ok: true, code, expiresAt: toIso(now + INVITE_TTL_MS) };
  });
}
