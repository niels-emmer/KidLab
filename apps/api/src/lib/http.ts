import type { FastifyReply, FastifyRequest } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { previewProfile } from './preview';
import { readPreviewTier, resolveSession, type ResolvedSession } from './session';

export function fail(reply: FastifyReply, status: number, code: string, message: string): FastifyReply {
  return reply.code(status).send({ error: { code, message } });
}

export function notFound(reply: FastifyReply, message = 'Not found'): FastifyReply {
  return fail(reply, 404, 'not_found', message);
}

export function badRequest(reply: FastifyReply, message = 'Invalid request'): FastifyReply {
  return fail(reply, 400, 'bad_request', message);
}

/** The profile owned by a kid account (parents own none). */
export function profileForAccount(accountId: string): typeof schema.profiles.$inferSelect | null {
  const rows = getDb()
    .select()
    .from(schema.profiles)
    .where(eq(schema.profiles.accountId, accountId))
    .all();
  return rows[0] ?? null;
}

export function sessionAccount(req: FastifyRequest): ResolvedSession | null {
  return resolveSession(req);
}

/** Guard a route behind any logged-in account. */
export function requireSession(req: FastifyRequest, reply: FastifyReply): ResolvedSession | null {
  const session = resolveSession(req);
  if (!session) {
    fail(reply, 401, 'auth_required', 'Please log in to continue');
    return null;
  }
  return session;
}

/** Guard a route behind the parent account. */
export function requireParentSession(req: FastifyRequest, reply: FastifyReply): ResolvedSession | null {
  const session = requireSession(req, reply);
  if (!session) return null;
  if (session.account.role !== 'parent') {
    fail(reply, 403, 'parent_only', 'Only a grown-up can do that');
    return null;
  }
  return session;
}

/**
 * The learner profile a request should act as. A kid only ever has its own
 * linked profile. A parent normally has none, but while previewing a tier it
 * acts as that hidden preview profile so the kid pages work for real.
 */
export function activeProfile(
  session: ResolvedSession,
  req: FastifyRequest,
): typeof schema.profiles.$inferSelect | null {
  if (session.account.role === 'parent') {
    const tier = readPreviewTier(req);
    return tier ? previewProfile(tier) : null;
  }
  return profileForAccount(session.account.id);
}

/** A kid account (or a previewing parent) must resolve to a profile. */
export function requireKidProfile(
  session: ResolvedSession,
  reply: FastifyReply,
  req: FastifyRequest,
): typeof schema.profiles.$inferSelect | null {
  const profile = activeProfile(session, req);
  if (!profile) {
    fail(reply, 403, 'profile_required', 'This account has no learner profile');
    return null;
  }
  return profile;
}

/**
 * True when the session may act on `profileId`: the parent may act on any, a
 * kid only on its own linked profile.
 */
export function canAccessProfile(session: ResolvedSession, profileId: string): boolean {
  if (session.account.role === 'parent') return true;
  const profile = profileForAccount(session.account.id);
  return profile?.id === profileId;
}

/** 403 unless the session may act on `profileId`. */
export function requireProfileAccess(
  session: ResolvedSession,
  reply: FastifyReply,
  profileId: string,
): boolean {
  if (canAccessProfile(session, profileId)) return true;
  fail(reply, 403, 'forbidden', 'You can only work on your own profile');
  return false;
}

/**
 * SQLite stores timestamps as epoch milliseconds, but the HTTP contract exposes
 * ISO 8601 UTC strings — that is what the web client's types and `new Date()`
 * expect, and what every `curl` of the API should show.
 */
export function toIso(ms: number): string {
  return new Date(ms).toISOString();
}

export function zodMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'issues' in err) {
    const issues = (err as { issues: Array<{ path: Array<string | number>; message: string }> }).issues;
    return issues
      .map((i) => `${i.path.join('.') || 'body'}: ${i.message}`)
      .join('; ');
  }
  return err instanceof Error ? err.message : 'Invalid request';
}
