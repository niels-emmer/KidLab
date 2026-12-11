import crypto from 'node:crypto';
import { getDb, type DB } from '../db';
import { getSetting, removeSetting, setSetting } from './store';
import { onboardingState } from './onboarding';

/**
 * First-run setup token.
 *
 * A fresh install has no parent account, so `POST /api/setup` is unavoidably
 * unauthenticated. Without a shared secret, the first device that reaches the
 * port could claim the family install. While setup is pending the server mints
 * a one-time token, prints it *once per boot* to the container log (never to
 * the browser), and stores only a salted scrypt hash in `settings`.
 *
 * The token is rotated on every boot while setup remains incomplete: only a
 * hash is stored, so the plaintext cannot be reprinted, and rotation makes a
 * token that leaked from an earlier log useless. Operators who need a stable
 * token for a headless installer can set `SETUP_TOKEN`; it is used verbatim
 * (normalised for comparison) on every boot until setup completes.
 */

export const SETUP_TOKEN_KEY = 'setup_token';
export const SETUP_TOKEN_LABEL = 'KIDLAB FIRST-RUN SETUP TOKEN:';

/**
 * Human-friendly alphabet: no I, O, 0 or 1, so nobody has to guess whether a
 * character is a letter or a digit. 32 characters means a byte maps to one
 * symbol with no modulo bias.
 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GROUPS = 4;
const GROUP_LENGTH = 4;
const MIN_OVERRIDE_LENGTH = 8;

interface StoredSetupToken {
  salt: string;
  hash: string;
  createdAt: number;
}

/** `XXXX-XXXX-XXXX-XXXX` — 16 symbols, about 80 bits of entropy. */
export function generateSetupToken(): string {
  const bytes = crypto.randomBytes(GROUPS * GROUP_LENGTH);
  const groups: string[] = [];
  for (let group = 0; group < GROUPS; group += 1) {
    let text = '';
    for (let i = 0; i < GROUP_LENGTH; i += 1) {
      text += ALPHABET[bytes[group * GROUP_LENGTH + i] % ALPHABET.length];
    }
    groups.push(text);
  }
  return groups.join('-');
}

/** Case- and punctuation-insensitive: `abcd-efgh` and `ABCD EFGH` both work. */
export function normalizeSetupToken(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function hashToken(token: string, salt: string): string {
  return crypto.scryptSync(normalizeSetupToken(token), salt, 32).toString('hex');
}

function makeRecord(token: string): StoredSetupToken {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: hashToken(token, salt), createdAt: Date.now() };
}

function storedToken(db: DB): StoredSetupToken | null {
  const record = getSetting<StoredSetupToken>(db, SETUP_TOKEN_KEY);
  if (record && typeof record.salt === 'string' && typeof record.hash === 'string') return record;
  return null;
}

export function saveSetupToken(token: string, db: DB = getDb()): void {
  setSetting(db, SETUP_TOKEN_KEY, makeRecord(token));
}

export function clearSetupToken(db: DB = getDb()): void {
  removeSetting(db, SETUP_TOKEN_KEY);
}

/** Constant-time check of a submitted token against the stored salted hash. */
export function verifySetupToken(input: string | undefined, db: DB = getDb()): boolean {
  const record = storedToken(db);
  if (!record) return false;
  const normalized = normalizeSetupToken(input ?? '');
  if (!normalized) return false;
  const expected = Buffer.from(record.hash, 'hex');
  const actual = Buffer.from(hashToken(normalized, record.salt), 'hex');
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

/**
 * Boot hook. While the install still needs setup, mint (or adopt the
 * `SETUP_TOKEN` override) a token, store its hash, and print the plaintext once
 * in a fixed, grep-able line. After setup completes it removes any leftover
 * record and prints nothing.
 */
export function initSetupToken(db: DB = getDb()): void {
  if (!onboardingState(db).needsSetup) {
    if (storedToken(db)) clearSetupToken(db);
    return;
  }

  const override = (process.env.SETUP_TOKEN ?? '').trim();
  const token = override || generateSetupToken();
  if (override && normalizeSetupToken(override).length < MIN_OVERRIDE_LENGTH) {
    // Still honour it: a headless installer may deliberately choose a short
    // value. Make the risk visible once, without echoing the value.
    console.warn(
      `KidLab: SETUP_TOKEN is shorter than ${MIN_OVERRIDE_LENGTH} characters; choose a longer one.`,
    );
  }

  saveSetupToken(token, db);

  // Fixed single line so install scripts can poll for it. Do not add the token
  // to any HTTP response.
  console.log(`${SETUP_TOKEN_LABEL} ${token}`);
  console.log(
    'KidLab: enter this token on the first-run setup screen. It is printed once per boot while setup is pending; restarting before setup issues a new token.',
  );
}
