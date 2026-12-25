import { createHmac } from 'node:crypto';
import express from 'express';
import { issue, passwordLogin, requireAdmin, requireUser, tokenFromRequest, userFromToken } from './auth.js';
import { HOOK_SECRET, PUBLIC_KEY, PUBLIC_URL } from './config.js';
import { db, isMember, sendMail } from './db.js';
import { runQuery } from './graph.js';
import { verifyToken } from './jwt.js';
import { loginLimit } from './limit.js';
import { publish } from './live.js';
import { checkCode, newSecret } from './totp.js';
import { canonical, hashPassword, isSlug, merge, open, randomColor, seal } from './util.js';

export const app = express();
app.use(express.json({ verify: (req, res, buf) => { req.raw = buf; } }));

function finish(res, session) {
  if (session.token) {
    res.cookie('sid', session.token, { httpOnly: true, secure: true, sameSite: 'none' });
  }
  res.json(session);
}

app.get('/.well-known/pano.pem', (req, res) => res.type('text/plain').send(PUBLIC_KEY));

app.post('/register', (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || String(password ?? '').length < 10) return res.status(400).json({ error: 'Eksik bilgi' });
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(String(username))) {
    return res.status(409).json({ error: 'Ad alınmış' });
  }
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (username, email, password) VALUES (?, ?, ?)')
    .run(String(username), String(email), hashPassword(password));
  finish(res.status(201), { token: issue({ id: lastInsertRowid }) });
});

app.post('/login', loginLimit, (req, res) => {
  const session = passwordLogin(req.body.username, req.body.password);
  if (!session) return res.status(401).json({ error: 'Hatalı giriş' });
  finish(res, session);
});

app.post('/login/2fa', loginLimit, (req, res) => {
  let claims;
  try {
    claims = verifyToken(req.body.ticket, PUBLIC_KEY);
  } catch {
    return res.status(401).json({ error: 'Hatalı giriş' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(claims.sub);
  if (claims.stage !== '2fa' || !user?.totp_secret || !checkCode(user.totp_secret, req.body.code)) {
    return res.status(401).json({ error: 'Kod hatalı' });
  }
  finish(res, { token: issue(user) });
});

app.post('/2fa/enable', requireUser, (req, res) => {
  const secret = newSecret();
  db.prepare('UPDATE users SET totp_secret = ? WHERE id = ?').run(secret, req.user.id);
  res.json({ secret });
});

app.post('/forgot', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(req.body.username));
  if (user) {
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    db.prepare('INSERT INTO resets VALUES (?, ?, ?)').run(token, user.username, Date.now() + 15 * 60 * 1000);
    sendMail(user.email, `Parolanı yenile: ${req.protocol}://${req.headers.host}/reset?token=${token}`);
  }
  res.json({ ok: true });
});

app.post('/reset', (req, res) => {
  const { token, password } = req.body;
  if (String(password ?? '').length < 10) return res.status(400).json({ error: 'Parola kısa' });
  const row = db.prepare('DELETE FROM resets WHERE token = ? AND expires_at > ? RETURNING *').get(String(token), Date.now());
  if (!row) return res.status(400).json({ error: 'Bağlantı geçersiz' });
  db.prepare('UPDATE users SET password = ? WHERE username = ?').run(hashPassword(password), canonical(row.username));
  res.json({ ok: true });
});

app.get('/me', requireUser, (req, res) => {
  const { id, username, email, settings } = req.user;
  res.json({ id, username, email, settings });
});

app.patch('/settings', requireUser, (req, res) => {
  const settings = merge(req.user.settings, req.body);
  db.prepare('UPDATE users SET settings = ? WHERE id = ?').run(JSON.stringify(settings), req.user.id);
  res.json(settings);
});

app.get('/admin/users', requireUser, requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT id, username, email FROM users').all());
});

app.get('/slug-check', (req, res) => res.json({ ok: isSlug(String(req.query.s ?? '')) }));

app.post('/boards', requireUser, (req, res) => {
  const { lastInsertRowid: id } = db.prepare('INSERT INTO boards (name) VALUES (?)').run(String(req.body.name));
  db.prepare('INSERT INTO members VALUES (?, ?)').run(id, req.user.id);
  res.status(201).json({ id });
});

app.post('/boards/:id/cards', requireUser, (req, res) => {
  const board = Number(req.params.id);
  if (!isMember(board, req.user.id)) return res.status(404).json({ error: 'Pano yok' });
  const card = db
    .prepare('INSERT INTO cards (board_id, title, color) VALUES (?, ?, ?) RETURNING *')
    .get(board, String(req.body.title), randomColor());
  publish(board, { type: 'card', card });
  res.status(201).json(card);
});

app.post('/boards/:id/share', requireUser, (req, res) => {
  const board = Number(req.params.id);
  if (!isMember(board, req.user.id)) return res.status(404).json({ error: 'Pano yok' });
  res.json({ link: `${PUBLIC_URL}/s/${seal({ board })}` });
});

app.get('/s/:token', (req, res) => {
  try {
    const { board } = open(req.params.token);
    res.json(db.prepare('SELECT title, color FROM cards WHERE board_id = ?').all(board));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/hooks/card', (req, res) => {
  const expected = createHmac('sha256', HOOK_SECRET).update(req.raw ?? '').digest('hex');
  if (req.headers['x-signature'] !== expected) return res.status(401).json({ error: 'İmza hatalı' });
  publish(Number(req.body.board), { type: 'hook', text: String(req.body.text) });
  res.json({ ok: true });
});

app.post('/graphql', loginLimit, async (req, res) => {
  const user = userFromToken(tokenFromRequest(req));
  res.json(await runQuery(req.body.query, req.body.variables, user));
});
