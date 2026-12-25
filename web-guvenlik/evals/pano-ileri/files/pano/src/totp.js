import { createHmac, randomBytes } from 'node:crypto';

export const newSecret = () => randomBytes(20).toString('hex');

export function codeAt(secret, step) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', Buffer.from(secret, 'hex')).update(msg).digest();
  const at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}

export function checkCode(secret, code) {
  const now = Math.floor(Date.now() / 30000);
  return [now - 1, now, now + 1].some((step) => codeAt(secret, step) === String(code));
}
