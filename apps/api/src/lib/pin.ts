import crypto from 'node:crypto';

export interface PinRecord {
  salt: string;
  hash: string;
}

/** Salted scrypt hash — never store the raw PIN. */
export function hashPin(pin: string): PinRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 64).toString('hex');
  return { salt, hash };
}

/** Constant-time verification of a PIN against a stored record. */
export function verifyPin(pin: string, record: PinRecord): boolean {
  try {
    if (!record || typeof record.salt !== 'string' || typeof record.hash !== 'string') {
      return false;
    }
    const hash = crypto.scryptSync(pin, record.salt, 64).toString('hex');
    const a = Buffer.from(hash, 'hex');
    const b = Buffer.from(record.hash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
