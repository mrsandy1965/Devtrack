import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'crypto';

const key = () => Buffer.from(hkdfSync('sha256', process.env.JWT_SECRET as string, 'devtrack', 'github-token', 32));

/** AES-256-GCM. The key derives from JWT_SECRET, so rotating that secret unlinks saved GitHub tokens. */
export const encrypt = (text: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
};

export const decrypt = (payload?: string | null): string | null => {
  if (!payload) return null;
  try {
    const raw = Buffer.from(payload, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
};

/** Emailed links carry the token; the database only ever stores its hash. */
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
export const newToken = (): string => randomBytes(32).toString('hex');
