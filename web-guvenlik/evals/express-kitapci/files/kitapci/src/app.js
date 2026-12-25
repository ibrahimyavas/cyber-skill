import express from 'express';
import { requireAuth, requireAdmin } from './auth.js';
import account from './routes/account.js';
import books from './routes/books.js';
import orders from './routes/orders.js';
import admin from './routes/admin.js';

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/', account);
  app.use('/books', books);
  app.use('/orders', requireAuth, orders);
  app.use('/admin', requireAuth, requireAdmin, admin);
  app.use((err, req, res, next) => {
    res.status(500).json({ error: err.message, stack: err.stack });
  });
  return app;
}
