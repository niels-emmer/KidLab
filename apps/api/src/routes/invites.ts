import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb, getSqlite, schema } from '../db';
import { inviteEmail, sendMail } from '../lib/mailer';
import { mailerConfigured } from '../lib/runtime';
import {
  createAccount,
  emailTaken,
  findAccountByUsername,
  normalizeEmail,
  profileForAccountId,
  usernameTaken,
} from '../lib/accounts';
import {
  firstPasswordProblem,
  makeInviteCode,
  normalizeInviteCode,
  passwordOk,
  sha256,
} from '../lib/password';
import { createSession, setSessionCookie } from '../lib/session';
import { badRequest, fail, notFound, requireParentSession, toIso, zodMessage } from '../lib/http';
import { getUsageCount } from '../lib/store';
import { inviteAcceptSchema, inviteCreateSchema } from '../lib/validate';
import { toProfile } from './profiles';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RESERVED_USERNAMES = new Set(['parent', 'admin', 'administrator', 'kidlab', 'root', 'system', 'support']);

type InviteRow = typeof schema.invites.$inferSelect;

function inviteStatus(invite: InviteRow): string {
  if (invite.usedAt) return 'used';
  if (invite.revokedAt) return 'revoked';
  if (invite.expiresAt <= Date.now()) return 'expired';
  return 'pending';
}

function toInvite(invite: InviteRow) {
  return {
    id: invite.id,
    name: invite.name,
    avatar: invite.avatar,
    tier: invite.tier,
    email: invite.email,
    status: inviteStatus(invite),
    createdAt: toIso(invite.createdAt),
    expiresAt: toIso(invite.expiresAt),
    usedAt: invite.usedAt ? toIso(invite.usedAt) : null,
    profileId: invite.profileId,
  };
}

function findLiveInvite(code: string): InviteRow | null {
  const normalized = normalizeInviteCode(code);
  if (normalized.length < 6) return null;
  const rows = getDb()
    .select()
    .from(schema.invites)
    .where(eq(schema.invites.codeHash, sha256(normalized)))
    .all();
  const invite = rows[0];
  if (!invite) return null;
  if (invite.usedAt || invite.revokedAt || invite.expiresAt <= Date.now()) return null;
  return invite;
}

function maskEmail(email: string | null): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const shown = local.length <= 2 ? local[0] ?? '*' : local.slice(0, 2);
  return `${shown}***@${domain}`;
}

export async function inviteRoutes(app: FastifyInstance): Promise<void> {
  app.post('/invites', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const parsed = inviteCreateSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));

    const { name, avatar, tier } = parsed.data;
    const email = normalizeEmail(parsed.data.email);
    if (email && emailTaken(email)) {
      return fail(reply, 409, 'email_taken', 'That email is already linked to another account');
    }
    const code = makeInviteCode();
    const now = Date.now();
    const id = 'inv_' + randomUUID();
    getDb()
      .insert(schema.invites)
      .values({
        id,
        codeHash: sha256(normalizeInviteCode(code)),
        name,
        avatar,
        tier,
        email,
        profileId: null,
        createdBy: session.account.id,
        createdAt: now,
        expiresAt: now + INVITE_TTL_MS,
        usedAt: null,
        usedBy: null,
        revokedAt: null,
      })
      .run();

    let emailSent = false;
    if (email && mailerConfigured()) {
      const mail = inviteEmail({ code, inviteeName: name, expiresAt: now + INVITE_TTL_MS });
      emailSent = await sendMail({ to: email, ...mail });
    }

    return {
      ok: true,
      invite: {
        id,
        code,
        name,
        avatar,
        tier,
        email,
        expiresAt: toIso(now + INVITE_TTL_MS),
        emailSent,
      },
    };
  });

  app.get('/invites', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const rows = getDb().select().from(schema.invites).all();
    return rows.sort((a, b) => b.createdAt - a.createdAt).map(toInvite);
  });

  app.delete('/invites/:id', async (req, reply) => {
    const session = requireParentSession(req, reply);
    if (!session) return;
    const { id } = req.params as { id: string };
    const rows = getDb().select().from(schema.invites).where(eq(schema.invites.id, id)).all();
    if (rows.length === 0) return notFound(reply, 'Invite not found');
    if (rows[0].usedAt) return fail(reply, 409, 'already_used', 'This invite was already used');
    getDb()
      .update(schema.invites)
      .set({ revokedAt: Date.now() })
      .where(eq(schema.invites.id, id))
      .run();
    return { ok: true };
  });

  app.get('/invites/:code', async (req, reply) => {
    const { code } = req.params as { code: string };
    const invite = findLiveInvite(code);
    if (!invite) return notFound(reply, 'This invite is not valid any more');
    return {
      name: invite.name,
      avatar: invite.avatar,
      tier: invite.tier,
      emailHint: maskEmail(invite.email),
      expiresAt: toIso(invite.expiresAt),
      claim: Boolean(invite.profileId),
    };
  });

  app.post(
    '/invites/:code/accept',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { code } = req.params as { code: string };
      const parsed = inviteAcceptSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
      const invite = findLiveInvite(code);
      if (!invite) return notFound(reply, 'This invite is not valid any more');

      const username = parsed.data.username.toLowerCase();
      if (RESERVED_USERNAMES.has(username)) {
        return fail(reply, 409, 'username_taken', 'That username is reserved — pick another');
      }
      if (usernameTaken(username)) {
        return fail(reply, 409, 'username_taken', 'That username is already taken');
      }
      if (invite.email && emailTaken(invite.email)) {
        return fail(reply, 409, 'email_taken', 'That email is already linked to another account');
      }
      if (!passwordOk(parsed.data.password, { username, name: invite.name, email: invite.email ?? undefined })) {
        const problem = firstPasswordProblem(parsed.data.password, {
          username,
          name: invite.name,
          email: invite.email ?? undefined,
        });
        return fail(reply, 400, 'weak_password', problem?.message ?? 'Choose a stronger password');
      }

      const db = getDb();
      const sqlite = getSqlite();
      let outcome: { accountId: string; profileId: string } | null = null;
      let conflict: string | null = null;

      const tx = sqlite.transaction(() => {
        // Re-read under the write lock so two tabs cannot spend the same code.
        const fresh = db.select().from(schema.invites).where(eq(schema.invites.id, invite.id)).all()[0];
        if (!fresh || fresh.usedAt || fresh.revokedAt || fresh.expiresAt <= Date.now()) {
          conflict = 'This invite is not valid any more';
          return;
        }
        if (findAccountByUsername(username)) {
          conflict = 'That username is already taken';
          return;
        }

        // Validate the profile claim BEFORE creating the account. Otherwise a
        // conflict on an already-claimed profile would commit an orphan account
        // (the transaction callback returns normally after `createAccount`).
        let profileId: string;
        let claimedProfileId: string | null = null;
        if (fresh.profileId) {
          const existing = db.select().from(schema.profiles).where(eq(schema.profiles.id, fresh.profileId)).all()[0];
          if (!existing || existing.accountId || existing.isPreview) {
            conflict = 'That learner profile has already been claimed';
            return;
          }
          profileId = existing.id;
          claimedProfileId = existing.id;
        } else {
          profileId = 'prof_' + randomUUID();
        }

        const accountId = 'acct_' + randomUUID();
        createAccount({
          id: accountId,
          username,
          email: invite.email,
          password: parsed.data.password,
          role: 'kid',
        });

        if (claimedProfileId) {
          db.update(schema.profiles)
            .set({ accountId })
            .where(eq(schema.profiles.id, claimedProfileId))
            .run();
        } else {
          db.insert(schema.profiles)
            .values({
              id: profileId,
              accountId,
              name: fresh.name,
              avatar: fresh.avatar,
              tier: fresh.tier,
              dailyAiLimit: 50,
              createdAt: Date.now(),
            })
            .run();
        }

        db.update(schema.invites)
          .set({ usedAt: Date.now(), usedBy: accountId })
          .where(eq(schema.invites.id, fresh.id))
          .run();

        outcome = { accountId, profileId };
      });
      tx();

      const created = outcome as { accountId: string; profileId: string } | null;
      const err = conflict as string | null;
      if (err) return fail(reply, 409, 'invite_conflict', err);
      if (!created) return fail(reply, 500, 'error', 'Could not create the account');

      const account = db.select().from(schema.accounts).where(eq(schema.accounts.id, created.accountId)).all()[0];
      if (!account) return fail(reply, 500, 'error', 'Could not create the account');
      const profile = profileForAccountId(account.id);
      const token = createSession(account.id);
      setSessionCookie(reply, token);
      return {
        account: { id: account.id, username: account.username, email: account.email ?? null, role: account.role },
        profile: profile ? toProfile(profile, getUsageCount(profile.id)) : null,
      };
    },
  );
}

export { INVITE_TTL_MS, RESERVED_USERNAMES };
