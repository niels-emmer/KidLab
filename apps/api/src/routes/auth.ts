import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { and, eq, gte, isNull, lt } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { sendMail, resetEmail } from '../lib/mailer';
import { previewProfile } from '../lib/preview';
import { appUrl, mailerConfigured } from '../lib/runtime';
import {
  findAccountByUsername,
  profileForAccountId,
  setAccountPassword,
  toPublicAccount,
  type AccountRow,
} from '../lib/accounts';
import {
  PASSWORD_RULES,
  firstPasswordProblem,
  hashPassword,
  passwordOk,
  randomToken,
  sha256,
  verifyPassword,
} from '../lib/password';
import {
  clearPreviewCookie,
  clearSessionCookie,
  createSession,
  deleteAccountSessions,
  deleteSession,
  readPreviewTier,
  readSessionToken,
  resolveSession,
  setSessionCookie,
} from '../lib/session';
import { badRequest, fail, requireSession, zodMessage } from '../lib/http';
import { getUsageCount } from '../lib/store';
import {
  changePasswordSchema,
  loginSchema,
  passwordCheckSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
} from '../lib/validate';
import { toProfile } from './profiles';

const MAX_FAILURES = 5;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const RESET_REQUESTS_PER_HOUR = 3;

/** A dummy hash so a missing username costs the same scrypt time as a real one. */
const DUMMY_RECORD = hashPassword('not-a-real-password');

function accountContext(account: AccountRow) {
  const profile = profileForAccountId(account.id);
  return { username: account.username, name: profile?.name, email: account.email ?? undefined };
}

function serializeAccount(
  account: AccountRow,
  profileOverride?: typeof schema.profiles.$inferSelect | null,
) {
  const profile = profileOverride ?? profileForAccountId(account.id);
  return {
    account: toPublicAccount(account),
    profile: profile ? toProfile(profile, getUsageCount(profile.id)) : null,
  };
}

function recordAttempt(username: string, ip: string, success: boolean): void {
  const db = getDb();
  db.insert(schema.loginAttempts)
    .values({ id: 'att_' + randomUUID(), username, ip, success: success ? 1 : 0, at: Date.now() })
    .run();
  // Keep the table small: a rolling day is more than the lockout window needs.
  db.delete(schema.loginAttempts).where(lt(schema.loginAttempts.at, Date.now() - 86_400_000)).run();
}

function clearFailures(username: string, ip: string): void {
  // Keep successful attempts as history; drop the failure window for this pair.
  getDb()
    .delete(schema.loginAttempts)
    .where(
      and(
        eq(schema.loginAttempts.username, username),
        eq(schema.loginAttempts.ip, ip),
        eq(schema.loginAttempts.success, 0),
      ),
    )
    .run();
}

function isLocked(username: string, ip: string): boolean {
  const since = Date.now() - LOCK_MS;
  const rows = getDb()
    .select()
    .from(schema.loginAttempts)
    .where(
      and(
        eq(schema.loginAttempts.username, username),
        eq(schema.loginAttempts.ip, ip),
        eq(schema.loginAttempts.success, 0),
        gte(schema.loginAttempts.at, since),
      ),
    )
    .all();
  return rows.length >= MAX_FAILURES;
}

function clientIp(req: FastifyRequest): string {
  return req.ip || 'unknown';
}

function setLoginCookie(reply: FastifyReply, accountId: string): void {
  const token = createSession(accountId);
  setSessionCookie(reply, token);
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/auth/login', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const username = parsed.data.username.trim().toLowerCase();
    const ip = clientIp(req);

    if (isLocked(username, ip)) {
      return fail(reply, 429, 'locked', 'Too many tries. Wait a few minutes, then try again.');
    }

    const account = findAccountByUsername(username);
    const ok = verifyPassword(
      parsed.data.password,
      account ? { hash: account.passwordHash, salt: account.passwordSalt } : DUMMY_RECORD,
    );

    if (!account || !ok) {
      recordAttempt(username, ip, false);
      return fail(reply, 401, 'bad_credentials', "That username or password didn't match.");
    }

    clearFailures(username, ip);
    recordAttempt(username, ip, true);
    clearPreviewCookie(reply);
    setLoginCookie(reply, account.id);
    return serializeAccount(account);
  });

  app.post('/auth/logout', async (req, reply) => {
    const token = readSessionToken(req);
    if (token) deleteSession(sha256(token));
    clearPreviewCookie(reply);
    clearSessionCookie(reply);
    return { ok: true };
  });

  app.get('/auth/me', async (req, reply) => {
    const session = resolveSession(req);
    if (!session) return fail(reply, 401, 'auth_required', 'Please log in to continue');
    // Refresh the cookie's Max-Age so an active session really rolls forward.
    const token = readSessionToken(req);
    if (token) setSessionCookie(reply, token);
    const tier = session.account.role === 'parent' ? readPreviewTier(req) : null;
    return serializeAccount(session.account, tier ? previewProfile(tier) : null);
  });

  app.post('/auth/password/check', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = passwordCheckSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const { password } = parsed.data;
    const ctx = {
      username: parsed.data.username,
      name: parsed.data.name,
      email: parsed.data.email,
    };
    const issues = PASSWORD_RULES.map((rule) => ({
      id: rule.id,
      label: rule.label,
      hint: rule.hint,
      passed: rule.test(password, ctx),
    }));
    const tooLong = password.length > 200;
    return {
      ok: password.length > 0 && !tooLong && issues.every((i) => i.passed),
      issues,
    };
  });

  app.post('/auth/password/change', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const session = requireSession(req, reply);
    if (!session) return;
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const account = session.account;
    if (!verifyPassword(parsed.data.currentPassword, { hash: account.passwordHash, salt: account.passwordSalt })) {
      return fail(reply, 401, 'bad_password', 'Your current password is wrong');
    }
    if (!passwordOk(parsed.data.newPassword, accountContext(account))) {
      const problem = firstPasswordProblem(parsed.data.newPassword, accountContext(account));
      return fail(reply, 400, 'weak_password', problem?.message ?? 'Choose a stronger password');
    }
    setAccountPassword(account.id, parsed.data.newPassword);
    deleteAccountSessions(account.id, session.tokenHash);
    return { ok: true };
  });

  app.post(
    '/auth/password/reset-request',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = passwordResetRequestSchema.safeParse(req.body);
      // Always the same answer: never reveal whether an account or email exists.
      const generic = { ok: true };
      if (!parsed.success) return generic;
      const username = parsed.data.username.trim().toLowerCase();
      const account = findAccountByUsername(username);
      if (!account || !account.email || !mailerConfigured() || !appUrl()) return generic;

      const db = getDb();
      const since = Date.now() - 60 * 60 * 1000;
      const recent = db
        .select()
        .from(schema.passwordResets)
        .where(and(eq(schema.passwordResets.accountId, account.id), gte(schema.passwordResets.createdAt, since)))
        .all();
      if (recent.length >= RESET_REQUESTS_PER_HOUR) return generic;

      const token = randomToken(32);
      const now = Date.now();
      db.insert(schema.passwordResets)
        .values({
          id: 'rst_' + randomUUID(),
          accountId: account.id,
          tokenHash: sha256(token),
          createdAt: now,
          expiresAt: now + RESET_TTL_MS,
          usedAt: null,
        })
        .run();

      const mail = resetEmail({ username: account.username, token, expiresAt: now + RESET_TTL_MS });
      // Fire-and-forget: the response must not reveal whether mail is being sent.
      void sendMail({ to: account.email, ...mail });
      return generic;
    },
  );

  app.post('/auth/password/reset', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = passwordResetSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    const db = getDb();
    const tokenHash = sha256(parsed.data.token);
    const rows = db
      .select()
      .from(schema.passwordResets)
      .where(and(eq(schema.passwordResets.tokenHash, tokenHash), isNull(schema.passwordResets.usedAt)))
      .all();
    const reset = rows[0];
    if (!reset || reset.expiresAt <= Date.now()) {
      return fail(reply, 400, 'bad_token', 'That reset link is invalid or has expired');
    }
    const accounts = db.select().from(schema.accounts).where(eq(schema.accounts.id, reset.accountId)).all();
    const account = accounts[0];
    if (!account) return fail(reply, 400, 'bad_token', 'That reset link is invalid or has expired');
    if (!passwordOk(parsed.data.newPassword, accountContext(account))) {
      const problem = firstPasswordProblem(parsed.data.newPassword, accountContext(account));
      return fail(reply, 400, 'weak_password', problem?.message ?? 'Choose a stronger password');
    }
    setAccountPassword(account.id, parsed.data.newPassword);
    db.update(schema.passwordResets)
      .set({ usedAt: Date.now() })
      .where(eq(schema.passwordResets.id, reset.id))
      .run();
    // A reset means the old password may be compromised: end every session.
    deleteAccountSessions(account.id);
    return { ok: true };
  });
}
