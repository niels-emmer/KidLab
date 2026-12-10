import { and, eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { hashPassword } from './password';

export type AccountRow = typeof schema.accounts.$inferSelect;

export interface PublicAccount {
  id: string;
  username: string;
  email: string | null;
  role: 'kid' | 'parent';
}

export function toPublicAccount(account: AccountRow): PublicAccount {
  return {
    id: account.id,
    username: account.username,
    email: account.email ?? null,
    role: account.role,
  };
}

export function normalizeEmail(email: string | null | undefined): string | null {
  const value = (email ?? '').trim().toLowerCase();
  return value.length > 0 ? value : null;
}

export function findAccountByUsername(username: string): AccountRow | null {
  const rows = getDb()
    .select()
    .from(schema.accounts)
    .where(eq(schema.accounts.username, username.trim().toLowerCase()))
    .all();
  return rows[0] ?? null;
}

export function findAccountByEmail(email: string): AccountRow | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const rows = getDb().select().from(schema.accounts).where(eq(schema.accounts.email, normalized)).all();
  return rows[0] ?? null;
}

export function findAccountById(id: string): AccountRow | null {
  const rows = getDb().select().from(schema.accounts).where(eq(schema.accounts.id, id)).all();
  return rows[0] ?? null;
}

export function getParentAccount(): AccountRow | null {
  const rows = getDb()
    .select()
    .from(schema.accounts)
    .where(eq(schema.accounts.role, 'parent'))
    .all();
  return rows[0] ?? null;
}

export function hasParentAccount(): boolean {
  return getParentAccount() !== null;
}

export function countAccounts(): number {
  return getDb().select().from(schema.accounts).all().length;
}

export interface CreateAccountInput {
  id: string;
  username: string;
  email?: string | null;
  password: string;
  role: 'kid' | 'parent';
}

export function createAccount(input: CreateAccountInput): AccountRow {
  const record = hashPassword(input.password);
  const now = Date.now();
  const row = {
    id: input.id,
    username: input.username.trim().toLowerCase(),
    email: normalizeEmail(input.email),
    passwordHash: record.hash,
    passwordSalt: record.salt,
    role: input.role,
    createdAt: now,
    updatedAt: now,
    passwordChangedAt: now,
  };
  getDb().insert(schema.accounts).values(row).run();
  return row;
}

export function setAccountPassword(accountId: string, password: string): void {
  const record = hashPassword(password);
  const now = Date.now();
  getDb()
    .update(schema.accounts)
    .set({ passwordHash: record.hash, passwordSalt: record.salt, passwordChangedAt: now, updatedAt: now })
    .where(eq(schema.accounts.id, accountId))
    .run();
}

export function setAccountEmail(accountId: string, email: string | null): void {
  getDb()
    .update(schema.accounts)
    .set({ email: normalizeEmail(email), updatedAt: Date.now() })
    .where(eq(schema.accounts.id, accountId))
    .run();
}

/** The profile linked to a kid account (parents have none). */
export function profileForAccountId(accountId: string): typeof schema.profiles.$inferSelect | null {
  const rows = getDb()
    .select()
    .from(schema.profiles)
    .where(eq(schema.profiles.accountId, accountId))
    .all();
  return rows[0] ?? null;
}

/** Times a username is already in use (case-insensitive by storage). */
export function usernameTaken(username: string, exceptAccountId?: string): boolean {
  const account = findAccountByUsername(username);
  if (!account) return false;
  return exceptAccountId ? account.id !== exceptAccountId : true;
}

/** Times an email is already in use. */
export function emailTaken(email: string, exceptAccountId?: string): boolean {
  const account = findAccountByEmail(email);
  if (!account) return false;
  return exceptAccountId ? account.id !== exceptAccountId : true;
}

export function isParentAccount(account: AccountRow): boolean {
  return account.role === 'parent';
}

/** Resolve a kid account by an existing passwordless profile id. */
export function accountForProfile(profileId: string): AccountRow | null {
  const rows = getDb()
    .select()
    .from(schema.accounts)
    .innerJoin(schema.profiles, eq(schema.profiles.accountId, schema.accounts.id))
    .where(and(eq(schema.profiles.id, profileId), eq(schema.accounts.role, 'kid')))
    .all();
  return rows[0]?.accounts ?? null;
}
