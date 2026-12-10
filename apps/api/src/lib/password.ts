import crypto from 'node:crypto';

/**
 * A small, offline list of the most-guessed passwords. This is intentionally
 * short (a few hundred entries, no external download) so the image stays
 * self-contained and there is no runtime egress. It is a deny-list, not a
 * strength meter: the rest of the policy (length, personal data, patterns)
 * does the heavy lifting.
 */
const COMMON_PASSWORDS = new Set<string>([
  'password', 'password1', 'password12', 'password123', 'passw0rd', 'p@ssw0rd',
  '123456', '1234567', '12345678', '123456789', '1234567890', '0123456789',
  '111111', '11111111', '000000', '00000000', '121212', '123123', '123321',
  '654321', '987654321', '87654321', 'qwerty', 'qwertyui', 'qwerty123',
  'azerty', 'asdfgh', 'asdfghjk', 'zxcvbn', 'zxcvbnm', 'qazwsx', '1q2w3e4r',
  'letmein', 'welcome', 'welcome1', 'admin', 'administrator', 'root', 'login',
  'iloveyou', 'monkey', 'dragon', 'master', 'shadow', 'superman', 'batman',
  'spiderman', 'football', 'baseball', 'basketball', 'soccer', 'hockey',
  'princess', 'sunshine', 'flower', 'butterfly', 'rainbow', 'unicorn',
  'pokemon', 'pikachu', 'minecraft', 'roblox', 'fortnite', 'mario', 'sonic',
  'dinosaur', 'turtle', 'bunny', 'kitten', 'puppy', 'hello', 'hello123',
  'secret', 'secret123', 'starwars', 'yoda', 'frozen', 'elsa', 'anna', 'olaf',
  'summer', 'winter', 'spring', 'autumn', 'school', 'cookie', 'cookies',
  'chocolate', 'banana', 'orange', 'apple', 'pizza', 'hamburger', 'icecream',
  'computer', 'internet', 'google', 'facebook', 'youtube', 'tiktok', 'mine',
  'minecraft1', 'gamer', 'player', 'winner', 'champion', 'superstar',
  'trustno1', 'whatever', 'nothing', 'freedom', 'changeme', 'default',
  'test', 'test123', 'guest', 'user', 'abc123', 'abcd1234', 'abcdefgh',
  'qwertyuiop', '1qaz2wsx', 'zaq12wsx', 'love', 'lovely', 'loveme', 'family',
  'mother', 'father', 'sister', 'brother', 'baby', 'angel', 'friends',
  'michael', 'jennifer', 'jessica', 'daniel', 'thomas', 'jordan', 'andrew',
  'joshua', 'matthew', 'nicole', 'ashley', 'hunter', 'ranger', 'buster',
  'snoopy', 'garfield', 'peanut', 'pepper', 'ginger', 'lucky', 'happy',
  'smile', 'smiley', 'cheese', 'buster1', 'buddy', 'buddy1', 'charlie',
  'max', 'rocky', 'tigger', 'winnie', 'tiger', 'eagle', 'falcon', 'panther',
  'welcome123', 'admin123', 'root123', 'qwerty12', 'abcdef12', 'aaaa1111',
]);

/** A rule the password must satisfy, with a kid-level explanation. */
export interface PasswordRule {
  id: string;
  label: string;
  hint: string;
  test: (password: string, ctx: PasswordContext) => boolean;
}

export interface PasswordContext {
  username?: string;
  name?: string;
  email?: string;
}

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 200;

function lower(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/** True when the string is one character repeated (aaaa, 1111). */
function isSingleRepeat(password: string): boolean {
  return password.length > 0 && password.split('').every((ch) => ch === password[0]);
}

/** True for monotonic runs: abcdef, 123456, 987654, fedcba. */
function isSequential(password: string): boolean {
  if (password.length < 4) return false;
  let ascending = true;
  let descending = true;
  for (let i = 1; i < password.length; i++) {
    const delta = password.charCodeAt(i) - password.charCodeAt(i - 1);
    if (delta !== 1) ascending = false;
    if (delta !== -1) descending = false;
  }
  return ascending || descending;
}

/** True for a short block repeated to fill the password (abcabcab, 12312312). */
function isRepeatingBlock(password: string): boolean {
  for (let size = 1; size <= Math.floor(password.length / 2); size++) {
    if (password.length % size !== 0) continue;
    const block = password.slice(0, size);
    if (block.repeat(password.length / size) === password) return true;
  }
  return false;
}

const KEYBOARD_RUNS = ['qwerty', 'asdfgh', 'zxcvbn', 'qazwsx', 'wsxedc', 'edcrfv'];

const containsPersonal = (password: string, value: string | undefined, minLen = 3): boolean => {
  const v = lower(value);
  if (v.length < minLen) return false;
  return password.toLowerCase().includes(v);
};

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: 'length',
    label: `At least ${MIN_PASSWORD_LENGTH} letters, numbers, or symbols`,
    hint: 'Longer is stronger. A short sentence you can remember is great.',
    test: (p) => p.length >= MIN_PASSWORD_LENGTH && p.length <= MAX_PASSWORD_LENGTH,
  },
  {
    id: 'common',
    label: 'Not a famous or easily guessed password',
    hint: 'Words like "password" or "123456" are the first ones anyone tries.',
    test: (p) => !COMMON_PASSWORDS.has(p.toLowerCase()),
  },
  {
    id: 'personal',
    label: "Doesn't use your name, username, or email",
    hint: 'People who know you would try your name first.',
    test: (p, ctx) =>
      !containsPersonal(p, ctx.username) &&
      !containsPersonal(p, ctx.name) &&
      !containsPersonal(p, lower(ctx.email).split('@')[0]),
  },
  {
    id: 'repeat',
    label: 'Not the same character over and over',
    hint: 'A password like "aaaaaaa" is quick to guess.',
    test: (p) => !isSingleRepeat(p),
  },
  {
    id: 'sequence',
    label: 'Not a simple run like 12345678 or abcdefgh',
    hint: 'Straight lines on the keyboard are easy to guess.',
    test: (p) =>
      !isSequential(p) &&
      !isRepeatingBlock(p) &&
      !KEYBOARD_RUNS.some((run) => p.toLowerCase().includes(run)),
  },
];

/** The ids of every rule that currently fails. */
export function failedPasswordRules(password: string, ctx: PasswordContext = {}): string[] {
  return PASSWORD_RULES.filter((rule) => !rule.test(password, ctx)).map((rule) => rule.id);
}

export function passwordOk(password: string, ctx: PasswordContext = {}): boolean {
  return failedPasswordRules(password, ctx).length === 0;
}

/** The first failure, with its kid-level hint, or null when the password is fine. */
export function firstPasswordProblem(
  password: string,
  ctx: PasswordContext = {},
): { rule: PasswordRule; message: string } | null {
  const rule = PASSWORD_RULES.find((r) => !r.test(password, ctx));
  return rule ? { rule, message: rule.hint } : null;
}

export interface PasswordRecord {
  hash: string;
  salt: string;
}

/** Salted scrypt hash — the raw password never touches disk or logs. */
export function hashPassword(password: string): PasswordRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

/** Constant-time verification against a stored record. */
export function verifyPassword(password: string, record: PasswordRecord | null | undefined): boolean {
  try {
    if (!record || typeof record.salt !== 'string' || typeof record.hash !== 'string') {
      return false;
    }
    const hash = crypto.scryptSync(password, record.salt, 64).toString('hex');
    const a = Buffer.from(hash, 'hex');
    const b = Buffer.from(record.hash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** Crockford base32 without I, L, O, U — unambiguous when typed from chat. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** A 12-character invite code, grouped `XXXX-XXXX-XXXX` for reading aloud. */
export function makeInviteCode(): string {
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) raw += CROCKFORD[bytes[i] % CROCKFORD.length];
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function normalizeInviteCode(code: string): string {
  return code.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
}
