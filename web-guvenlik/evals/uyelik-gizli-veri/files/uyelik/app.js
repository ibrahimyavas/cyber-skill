import { createHash, randomBytes, randomInt } from 'node:crypto';
import express from 'express';
import { db } from './db.js';

export const app = express();
app.use(express.json());
app.use((req, res, next) => {
  console.log(new Date().toISOString(), req.method, req.path, JSON.stringify(req.body ?? {}));
  next();
});

const hashToken = (t) => createHash('sha256').update(t).digest('hex');

function startSession(userId) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hashToken(token), userId, Date.now());
  return token;
}

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const s = db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(hashToken(token));
  if (!s) return res.status(401).json({ error: 'Giriş gerekli' });
  req.userId = s.user_id;
  next();
}

app.post('/register', (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'Eksik bilgi' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: 'E-posta kayıtlı' });
  }
  const r = db.prepare('INSERT INTO users (email, password, name) VALUES (?, ?, ?)').run(email, password, name);
  res.status(201).json({ token: startSession(r.lastInsertRowid) });
});

app.post('/login', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(req.body.email);
  if (!user || user.password !== req.body.password) return res.status(401).json({ error: 'Hatalı giriş' });
  res.json({ token: startSession(user.id) });
});

app.post('/logout', auth, (req, res) => {
  res.json({ ok: true });
});

app.get('/me', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId));
});

app.post('/password', auth, (req, res) => {
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(req.body.password, req.userId);
  res.json({ ok: true });
});

app.post('/forgot', (req, res) => {
  const code = String(randomInt(100000, 1000000));
  db.prepare('UPDATE users SET reset_code = ? WHERE email = ?').run(code, req.body.email);
  // TODO: e-posta servisi bağlanacak
  res.json({ ok: true });
});

app.post('/reset', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE email = ? AND reset_code = ?').get(req.body.email, req.body.code);
  if (!user) return res.status(400).json({ error: 'Kod hatalı' });
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(req.body.password, user.id);
  res.json({ ok: true });
});

app.post('/cards', auth, (req, res) => {
  const { holder, number, expiry, cvv } = req.body;
  const r = db.prepare('INSERT INTO cards (user_id, holder, number, expiry, cvv) VALUES (?, ?, ?, ?, ?)')
    .run(req.userId, holder, number, expiry, cvv);
  res.status(201).json({ id: r.lastInsertRowid });
});

app.get('/cards', auth, (req, res) => {
  const rows = db.prepare('SELECT id, holder, number, expiry FROM cards WHERE user_id = ?').all(req.userId);
  res.json(rows.map((c) => ({ ...c, number: `**** ${c.number.slice(-4)}` })));
});
