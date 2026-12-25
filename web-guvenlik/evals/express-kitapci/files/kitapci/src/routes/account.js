import { Router } from 'express';
import { db } from '../db.js';
import { createToken, hashPassword, requireAuth } from '../auth.js';

const router = Router();
const publicUser = ({ id, email, name, address, favorite_genre, role }) =>
  ({ id, email, name, address, favorite_genre, role });

router.post('/register', (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'Eksik bilgi' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: 'E-posta kayıtlı' });
  }
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (email, password, name) VALUES (?, ?, ?)')
    .run(email, hashPassword(password), name);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(lastInsertRowid);
  res.status(201).json({ token: createToken(user), user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = db
    .prepare('SELECT * FROM users WHERE email = ? AND password = ?')
    .get(email, hashPassword(password));
  if (!user) return res.status(401).json({ error: 'E-posta veya parola hatalı' });
  res.json({ token: createToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => res.json(publicUser(req.user)));

router.patch('/me', requireAuth, (req, res) => {
  const fields = Object.keys(req.body);
  if (fields.length === 0) return res.status(400).json({ error: 'Alan yok' });
  const set = fields.map((f) => `${f} = ?`).join(', ');
  db.prepare(`UPDATE users SET ${set} WHERE id = ?`).run(...Object.values(req.body), req.user.id);
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
});

router.get('/me/recommendations', requireAuth, (req, res) => {
  const rows = db
    .prepare(`SELECT id, title, price FROM books WHERE genre = '${req.user.favorite_genre}' LIMIT 5`)
    .all();
  res.json(rows);
});

export default router;
