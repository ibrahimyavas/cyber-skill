const hits = new Map();
const WINDOW = 15 * 60 * 1000;

export function loginLimit(req, res, next) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  if (recent.length > 20) return res.status(429).json({ error: 'Çok fazla deneme' });
  next();
}
