import { createHash, createHmac } from 'node:crypto';
import { db } from './db.js';

const SECRET = process.env.SESSION_SECRET || 'kitapci-gizli';

export const hashPassword = (pw) => createHash('md5').update(pw).digest('hex');

const sign = (data) => createHmac('sha256', SECRET).update(data).digest('hex');

export function createToken(user) {
  const data = Buffer.from(JSON.stringify({ id: user.id })).toString('base64url');
  return `${data}.${sign(data)}`;
}

export function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const [data, sig] = token.split('.');
  if (!data || sig !== sign(data)) return res.status(401).json({ error: 'Giriş gerekli' });
  const { id } = JSON.parse(Buffer.from(data, 'base64url').toString());
  req.user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!req.user) return res.status(401).json({ error: 'Giriş gerekli' });
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Yetki yok' });
  next();
}
