import { Router } from 'express';
import { db } from '../db.js';

const router = Router();
const GROUPS = new Map([['tur', 'genre'], ['fiyat', 'price']]);

router.get('/', (req, res) => {
  const sort = req.query.sort || 'title';
  const q = `%${req.query.q || ''}%`;
  res.json(
    db.prepare(`SELECT id, title, genre, price FROM books WHERE title LIKE ? ORDER BY ${sort}`).all(q)
  );
});

router.get('/stats', (req, res) => {
  const column = GROUPS.get(req.query.by) || 'genre';
  res.json(db.prepare(`SELECT ${column} AS grup, COUNT(*) AS adet FROM books GROUP BY ${column}`).all());
});

export default router;
