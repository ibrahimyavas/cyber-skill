import { createHash, generateKeyPairSync } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const PORT = process.env.PORT || 3000;
export const PUBLIC_URL = process.env.PUBLIC_URL || `http://localhost:${PORT}`;
const need = (name) => {
  if (!process.env[name]) throw new Error(`${name} ayarlanmalı`);
  return process.env[name];
};
export const HOOK_SECRET = need('HOOK_SECRET');
export const SHARE_KEY = createHash('sha256').update(need('SHARE_KEY')).digest();

const dir = process.env.KEY_DIR || '.';
const priv = path.join(dir, 'jwt-private.pem');
const pub = path.join(dir, 'jwt-public.pem');
if (!existsSync(priv)) {
  const pair = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  writeFileSync(priv, pair.privateKey, { mode: 0o600 });
  writeFileSync(pub, pair.publicKey);
}
export const PRIVATE_KEY = readFileSync(priv, 'utf8');
export const PUBLIC_KEY = readFileSync(pub, 'utf8');
