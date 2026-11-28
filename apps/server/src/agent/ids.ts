import crypto from 'crypto';

export const newId = (prefix: string) => `${prefix}_${crypto.randomBytes(10).toString('hex')}`;

/** Deterministic 31-bit seed from any string (used for reproducible procedural generation). */
export const seedFrom = (value: string): number => {
  const h = crypto.createHash('sha256').update(value).digest();
  return h.readUInt32BE(0) & 0x7fffffff;
};
