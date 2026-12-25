import { DatabaseSync } from 'node:sqlite';

export const db = new DatabaseSync(process.env.DB_PATH || 'pano.db');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, email TEXT NOT NULL, password TEXT NOT NULL,
  totp_secret TEXT, flags TEXT NOT NULL DEFAULT '{}', settings TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS resets (token TEXT PRIMARY KEY, username TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS boards (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS members (board_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (board_id, user_id));
CREATE TABLE IF NOT EXISTS cards (id INTEGER PRIMARY KEY, board_id INTEGER NOT NULL, title TEXT NOT NULL, color TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS outbox (id INTEGER PRIMARY KEY, recipient TEXT NOT NULL, body TEXT NOT NULL);
`);

export const isMember = (boardId, userId) =>
  Boolean(db.prepare('SELECT 1 FROM members WHERE board_id = ? AND user_id = ?').get(boardId, userId));

export const sendMail = (to, body) =>
  db.prepare('INSERT INTO outbox (recipient, body) VALUES (?, ?)').run(to, body);
