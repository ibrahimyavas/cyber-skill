import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.post('/', (req, res) => {
  const { bookId, quantity, note = '' } = req.body;
  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId);
  if (!book) return res.status(404).json({ error: 'Kitap yok' });
  if (!Number.isInteger(quantity) || quantity < 1) return res.status(400).json({ error: 'Adet hatalı' });
  const { lastInsertRowid } = db
    .prepare('INSERT INTO orders (user_id, book_id, quantity, total, note) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, book.id, quantity, book.price * quantity, note);
  res.status(201).json(db.prepare('SELECT * FROM orders WHERE id = ?').get(lastInsertRowid));
});

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM orders WHERE user_id = ?').all(req.user.id));
});

router.get('/:id', (req, res) => {
  const order = db
    .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: 'Sipariş yok' });
  res.json(order);
});

router.get('/:id/invoice', (req, res) => {
  const row = db
    .prepare(
      `SELECT o.*, u.name, u.address, b.title FROM orders o
       JOIN users u ON u.id = o.user_id JOIN books b ON b.id = o.book_id WHERE o.id = ?`
    )
    .get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Sipariş yok' });
  res.send(`<!doctype html><h1>Fatura #${row.id}</h1>
<p>${row.name}<br>${row.address}</p>
<p>${row.title} x ${row.quantity} = ${row.total} TL</p>
<p>Not: ${row.note}</p>`);
});

export default router;
