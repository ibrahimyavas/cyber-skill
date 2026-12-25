import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/orders', (req, res) => {
  const rows = db.prepare('SELECT o.*, u.name FROM orders o JOIN users u ON u.id = o.user_id').all();
  res.send(`<!doctype html><table>${rows
    .map((r) => `<tr><td>${r.id}</td><td>${r.name}</td><td>${r.total}</td><td>${r.note}</td></tr>`)
    .join('')}</table>`);
});

export default router;
