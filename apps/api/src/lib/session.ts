import type { FastifyReply, FastifyRequest } from 'fastify';
import { and, eq, lt, ne } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { env } from '../env';
import { randomToken, sha256 } from './password';

export const SESSION_COOKIE = 'kidlab_session';
const TTL_MS = env.sessionTtlDays * 24 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;

/** Parse the `Cookie` header into a plain map. There is only ever one ours. */
export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    let value = part.slice(idx + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      /* keep raw if malformed */
    }
    out[key] = value;
  }
  return out;
}

export function readSessionToken(req: FastifyRequest): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  return typeof token === 'string' && token.length > 0 ? token : null;
}

function cookieAttributes(): string {
  const attrs = ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${Math.floor(TTL_MS / 1000)}`];
  if (env.cookieSecure) attrs.push('Secure');
  return attrs.join('; ');
}

export function setSessionCookie(reply: FastifyReply, token: string): void {
  reply.header('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${cookieAttributes()}`);
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.header(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${env.cookieSecure ? '; Secure' : ''}`,
  );
}

export function createSession(accountId: string): string {
  const token = randomToken(TOKEN_BYTES);
  const now = Date.now();
  getDb()
    .insert(schema.sessions)
    .values({
      id: sha256(token),
      accountId,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + TTL_MS,
    })
    .run();
  return token;
}

export interface ResolvedSession {
  tokenHash: string;
  account: typeof schema.accounts.$inferSelect;
}

/**
 * Resolve the cookie to an account and roll its expiry forward. Returns null for
 * a missing, expired, or unknown token. Expired rows are deleted opportunistically.
 */
export function resolveSession(req: FastifyRequest): ResolvedSession | null {
  const token = readSessionToken(req);
  if (!token) return null;
  const tokenHash = sha256(token);
  const db = getDb();
  const rows = db.select().from(schema.sessions).where(eq(schema.sessions.id, tokenHash)).all();
  const session = rows[0];
  if (!session) return null;
  const now = Date.now();
  if (session.expiresAt <= now) {
    db.delete(schema.sessions).where(eq(schema.sessions.id, tokenHash)).run();
    return null;
  }
  const accounts = db.select().from(schema.accounts).where(eq(schema.accounts.id, session.accountId)).all();
  const account = accounts[0];
  if (!account) {
    db.delete(schema.sessions).where(eq(schema.sessions.id, tokenHash)).run();
    return null;
  }
  // Rolling 30-day window, refreshed at most once per minute to keep writes down.
  if (now - session.lastSeenAt > 60_000) {
    db.update(schema.sessions)
      .set({ lastSeenAt: now, expiresAt: now + TTL_MS })
      .where(eq(schema.sessions.id, tokenHash))
      .run();
  }
  return { tokenHash, account };
}

export function deleteSession(tokenHash: string): void {
  getDb().delete(schema.sessions).where(eq(schema.sessions.id, tokenHash)).run();
}

/** Kill every session for an account, optionally sparing the current one. */
export function deleteAccountSessions(accountId: string, exceptTokenHash?: string): void {
  const db = getDb();
  if (exceptTokenHash) {
    db.delete(schema.sessions)
      .where(and(eq(schema.sessions.accountId, accountId), ne(schema.sessions.id, exceptTokenHash)))
      .run();
  } else {
    db.delete(schema.sessions).where(eq(schema.sessions.accountId, accountId)).run();
  }
}

export function purgeExpiredSessions(): void {
  getDb().delete(schema.sessions).where(lt(schema.sessions.expiresAt, Date.now())).run();
}
