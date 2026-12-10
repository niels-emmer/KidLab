import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { env, llmConfigured, mailerConfigured } from '../env';
import { badRequest, fail, notFound, requireParentSession, toIso, zodMessage } from '../lib/http';
import { parentSettingsSchema } from '../lib/validate';
import { defaultDailyLimit, setSetting } from '../lib/store';
import { getLeaderboardEnabled, setLeaderboardEnabled } from '../lib/gamification';
import {
  findAccountById,
  profileForAccountId,
  setAccountPassword,
} from '../lib/accounts';
import { firstPasswordProblem, makeInviteCode, normalizeInviteCode, passwordOk, sha256 } from '../lib/password';
import { deleteAccountSessions } from '../lib/session';
import { INVITE_TTL_MS } from './invites';

export async function parentRoutes(app: FastifyInstance): Promise<void> {
  app.get('/parent/settings', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const db = getDb();
    return {
      llmConfigured: llmConfigured(),
      llmModel: env.llmModel || null,
      dailyAiLimitDefault: defaultDailyLimit(db),
      smtpConfigured: mailerConfigured(),
      appUrlConfigured: Boolean(env.appUrl),
      leaderboardEnabled: getLeaderboardEnabled(db),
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
