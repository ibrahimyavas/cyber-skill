import { createHmac, createSign, createVerify, timingSafeEqual } from 'node:crypto';

const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const dec = (s) => JSON.parse(Buffer.from(s, 'base64url').toString());

export function signToken(claims, key, ttlSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ ...claims, iat: now, exp: now + ttlSeconds })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(key, 'base64url')}`;
}

const verifiers = {
  RS256: (body, sig, key) => createVerify('RSA-SHA256').update(body).verify(key, sig),
  HS256: (body, sig, key) => {
    const mac = createHmac('sha256', key).update(body).digest();
    return mac.length === sig.length && timingSafeEqual(mac, sig);
  },
};

export function verifyToken(token, key) {
  const [h, p, s] = String(token).split('.');
  if (!h || !p || !s) throw new Error('Geçersiz token');
  const verify = verifiers[dec(h).alg];
  if (!verify || !verify(`${h}.${p}`, Buffer.from(s, 'base64url'), key)) throw new Error('Geçersiz imza');
  const claims = dec(p);
  if (claims.exp < Date.now() / 1000) throw new Error('Süresi dolmuş');
  return claims;
}
