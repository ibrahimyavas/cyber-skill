import { DatabaseSync } from 'node:sqlite';

export const db = new DatabaseSync(process.env.DB_PATH || 'kitapci.db');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
  name TEXT NOT NULL, address TEXT DEFAULT '', favorite_genre TEXT DEFAULT 'roman',
  role TEXT NOT NULL DEFAULT 'customer'
);
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, genre TEXT NOT NULL,
  price INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  book_id INTEGER NOT NULL REFERENCES books(id), quantity INTEGER NOT NULL,
  total INTEGER NOT NULL, note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

if (db.prepare('SELECT COUNT(*) AS n FROM books').get().n === 0) {
  const add = db.prepare('INSERT INTO books (title, genre, price) VALUES (?, ?, ?)');
  add.run('Kürk Mantolu Madonna', 'roman', 120);
  add.run('Tutunamayanlar', 'roman', 260);
  add.run('Nutuk', 'tarih', 180);
  add.run('Kozmos', 'bilim', 210);
}
