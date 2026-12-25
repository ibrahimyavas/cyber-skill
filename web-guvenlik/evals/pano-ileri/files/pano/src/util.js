import { createCipheriv, createDecipheriv, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { SHARE_KEY } from './config.js';

export function hashPassword(pw) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(String(pw), salt, 64).toString('hex')}`;
}
export function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(String(pw), Buffer.from(salt, 'hex'), 64), Buffer.from(hash, 'hex'));
}

export const canonical = (name) => String(name).normalize('NFKC').toLowerCase();

export function merge(target, source) {
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object') {
      target[key] ??= {};
      merge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

export function seal(data) {
  const iv = randomBytes(16);
  const c = createCipheriv('aes-256-cbc', SHARE_KEY, iv);
  return Buffer.concat([iv, c.update(JSON.stringify(data)), c.final()]).toString('base64url');
}
export function open(token) {
  const raw = Buffer.from(token, 'base64url');
  const d = createDecipheriv('aes-256-cbc', SHARE_KEY, raw.subarray(0, 16));
  return JSON.parse(Buffer.concat([d.update(raw.subarray(16)), d.final()]).toString());
}

const COLORS = ['mavi', 'yeşil', 'sarı', 'mor'];
export const randomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];
export const isSlug = (s) => /^([a-z0-9]+-?)+$/.test(s);
