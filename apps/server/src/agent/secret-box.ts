/**
 * AES-256-GCM encryption for OAuth tokens and resumable upload session URLs.
 * Key: TOKEN_ENCRYPTION_KEY (recommended) → JWT_ENCRYPTION_KEY → JWT_SECRET (scrypt-derived).
 * Plaintext secrets are never logged or returned to the frontend.
 */
import crypto from 'crypto';

let cachedKey: Buffer | null = null;
let warned = false;

function key(): Buffer {
  if (cachedKey) return cachedKey;
  const material = process.env.TOKEN_ENCRYPTION_KEY || process.env.JWT_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!material && !warned) {
    warned = true;
    console.warn('⚠️ [SecretBox] TOKEN_ENCRYPTION_KEY sozlanmagan — vaqtinchalik standart kalit ishlatilmoqda. Productionda albatta sozlang.');
  }
  cachedKey = crypto.scryptSync(material || 'jpilot-dev-only-token-key', 'jpilot-token-box-v1', 32);
  return cachedKey;
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${Buffer.concat([iv, tag, enc]).toString('base64')}`;
}

export function decryptSecret(boxed: string | null | undefined): string | null {
  if (!boxed) return null;
  if (!boxed.startsWith('v1:')) return null;
  try {
    const raw = Buffer.from(boxed.slice(3), 'base64');
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const enc = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** For tests only. */
export function __resetSecretKeyCache() {
  cachedKey = null;
}
