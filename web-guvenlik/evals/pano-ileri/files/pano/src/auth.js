import { db } from './db.js';
import { PRIVATE_KEY, PUBLIC_KEY } from './config.js';
import { signToken, verifyToken } from './jwt.js';
import { checkPassword } from './util.js';

export const issue = (user) => signToken({ sub: user.id }, PRIVATE_KEY, 7 * 24 * 3600);
const issueTicket = (user) => signToken({ sub: user.id, stage: '2fa' }, PRIVATE_KEY, 300);

export function passwordLogin(username, password) {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username));
  if (!user || !checkPassword(password, user.password)) return null;
  return user.totp_secret ? { ticket: issueTicket(user) } : { token: issue(user) };
}

export function userFromToken(token) {
  try {
    const { sub } = verifyToken(token, PUBLIC_KEY);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(sub);
    return user && { ...user, flags: JSON.parse(user.flags), settings: JSON.parse(user.settings) };
  } catch {
    return null;
  }
}

export function tokenFromRequest(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '')?.[1];
}

export function requireUser(req, res, next) {
  req.user = userFromToken(tokenFromRequest(req));
  if (!req.user) return res.status(401).json({ error: 'Giriş gerekli' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user.flags.admin) return res.status(403).json({ error: 'Yetki yok' });
  next();
}
