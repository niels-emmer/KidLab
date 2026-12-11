import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { eq, isNull } from 'drizzle-orm';
import { getDb, getSqlite, schema } from '../db';
import { createAccount, hasParentAccount, toPublicAccount } from '../lib/accounts';
import { firstPasswordProblem, makeInviteCode, normalizeInviteCode, passwordOk, sha256 } from '../lib/password';
import { createSession, setSessionCookie } from '../lib/session';
import { badRequest, fail, toIso, zodMessage } from '../lib/http';
import { getParentPinRecord, markSetupComplete, verifyParentPin } from '../lib/store';
import { clearSetupToken, verifySetupToken } from '../lib/setupToken';
import { migrateSchema, setupSchema } from '../lib/validate';
import { INVITE_TTL_MS } from './invites';

const PARENT_USERNAME = 'parent';
const PARENT_CONTEXT = { username: PARENT_USERNAME };

function createParent(password: string): string {
  const id = 'acct_' + randomUUID();
  createAccount({ id, username: PARENT_USERNAME, password, role: 'parent' });
  markSetupComplete(getDb());
  // The first-run token is one-time: drop it the moment a parent exists.
  clearSetupToken(getDb());
  return id;
}

/**
 * First-run setup and legacy-PIN migration. Unauthenticated by necessity: a
 * fresh install has no parent yet. Both are actionable only while no parent
 * account exists, and both create a session so the operator lands logged in.
 */
export async function setupRoutes(app: FastifyInstance): Promise<void> {
  app.post('/setup', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (hasParentAccount()) {
      return fail(reply, 409, 'already_setup', 'KidLab has already been set up');
    }
    // A legacy PIN install must prove control through /setup/migrate; never let
    // a fresh setup path claim it without the old PIN.
    if (getParentPinRecord()) {
      return fail(reply, 409, 'needs_migration', 'This install must be upgraded with its old parent PIN');
    }

    // The token gates an unauthenticated route on a fresh install. Check it
    // before parsing the rest so a wrong/missing token is always a 401.
    const body = (req.body ?? {}) as { setupToken?: unknown };
    const suppliedToken = typeof body.setupToken === 'string' ? body.setupToken : '';
    if (!verifySetupToken(suppliedToken)) {
      return fail(
        reply,
        401,
        'bad_setup_token',
        'That setup token did not match. Find the latest one in the server log or the installer output.',
      );
    }

    const parsed = setupSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
    if (!passwordOk(parsed.data.parentPassword, PARENT_CONTEXT)) {
      const problem = firstPasswordProblem(parsed.data.parentPassword, PARENT_CONTEXT);
      return fail(reply, 400, 'weak_password', problem?.message ?? 'Choose a stronger password');
    }

    let accountId = '';
    getSqlite().transaction(() => {
      if (hasParentAccount()) return;
      accountId = createParent(parsed.data.parentPassword);
    })();

    const createdId = accountId as string;
    if (!createdId) return fail(reply, 409, 'already_setup', 'KidLab has already been set up');
    const token = createSession(createdId);
    setSessionCookie(reply, token);
    const account = getDb().select().from(schema.accounts).where(eq(schema.accounts.id, createdId)).all()[0];
    return { ok: true, account: account ? toPublicAccount(account) : null, profile: null };
  });

  /**
   * Upgrade an install that predates accounts: the existing parent PIN proves
   * control once, then a real parent password is set. Every passwordless learner
   * profile gets a one-time claim invite, returned here so the parent can save
   * or share the codes.
   */
  app.post(
    '/setup/migrate',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      if (hasParentAccount()) {
        return fail(reply, 409, 'already_setup', 'KidLab has already been set up');
      }
      if (!getParentPinRecord()) {
        return fail(reply, 400, 'not_legacy', 'This install has no parent PIN to upgrade from');
      }
      const parsed = migrateSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(reply, zodMessage(parsed.error));
      if (!verifyParentPin(parsed.data.pin, getDb())) {
        return fail(reply, 401, 'bad_pin', 'That parent PIN is wrong');
      }
      if (!passwordOk(parsed.data.parentPassword, PARENT_CONTEXT)) {
        const problem = firstPasswordProblem(parsed.data.parentPassword, PARENT_CONTEXT);
        return fail(reply, 400, 'weak_password', problem?.message ?? 'Choose a stronger password');
      }

      const db = getDb();
      let parentId = '';
      const claims: Array<{
        profileId: string;
        name: string;
        avatar: string;
        tier: string;
        code: string;
        expiresAt: string;
      }> = [];

      getSqlite().transaction(() => {
        if (hasParentAccount()) return;
        parentId = createParent(parsed.data.parentPassword);
        const now = Date.now();
        const legacy = db
          .select()
          .from(schema.profiles)
          .where(isNull(schema.profiles.accountId))
          .all()
          .filter((profile) => !profile.isPreview);
        for (const profile of legacy) {
          const code = makeInviteCode();
          db.insert(schema.invites)
            .values({
              id: 'inv_' + randomUUID(),
              codeHash: sha256(normalizeInviteCode(code)),
              name: profile.name,
              avatar: profile.avatar,
              tier: profile.tier,
              email: null,
              profileId: profile.id,
              createdBy: parentId,
              createdAt: now,
              expiresAt: now + INVITE_TTL_MS,
              usedAt: null,
              usedBy: null,
              revokedAt: null,
            })
            .run();
          claims.push({
            profileId: profile.id,
            name: profile.name,
            avatar: profile.avatar,
            tier: profile.tier,
            code,
            expiresAt: toIso(now + INVITE_TTL_MS),
          });
        }
      })();

      const createdId = parentId as string;
      if (!createdId) return fail(reply, 409, 'already_setup', 'KidLab has already been set up');
      const token = createSession(createdId);
      setSessionCookie(reply, token);
      return { ok: true, account: { username: PARENT_USERNAME, role: 'parent' }, claims };
    },
  );
}

export { PARENT_USERNAME };
