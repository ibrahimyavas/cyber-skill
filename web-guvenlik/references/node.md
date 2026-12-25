# Node.js / TypeScript

Sorgu kütüphaneleri için `sql.md`, genel açıklar için `web.md`.

## Express ve benzerleri

- **Sıra önemlidir:** `app.use(requireAuth)` satırından önce tanımlanan route korunmaz. Router'ın nereye, hangi middleware ile bağlandığını izle.
- **Türler:** `req.query.x` dizi ya da nesne, `req.body.x` her şey olabilir. `?id[]=1` dize denetimini atlatır. TypeScript türü çalışma anında denetim değildir; giriş noktasında `typeof` ya da zod.
- Express 4 async route'ta fırlayan hata yakalanmaz ve süreci düşürebilir; Express 5 yakalar.
- `res.sendFile(path)` kullanıcı girdisiyle: `{ root: UPLOADS }` seçeneği ver, yolu birleştirme.
- `express-session`: `MemoryStore` canlı için değildir, `secret` ortamdan, girişte `req.session.regenerate()`.
- Proxy arkasında `trust proxy: true` istemcinin IP uydurmasına izin verir ve hız sınırını boşa çıkarır; proxy sayısını yaz.
- `res.send(\`<h1>${ad}</h1>\`)` XSS'tir; `res.json` ya da kaçıran şablon.

## Next.js

- **Server Action'lar herkese açık POST uçlarıdır.** Sayfanın korumalı olması action'ı korumaz; her action'ın içinde oturumu, yetkiyi ve girdiyi denetle. Aynısı `route.ts` için de geçerli.
- **Middleware/proxy tek savunma olmamalı.** `matcher` dışında kalan yolları kontrol et. CVE-2025-29927 middleware'i başlıkla atlatıyordu (düzeltme: 15.2.3, 14.2.25, 13.5.9, 12.3.5).
- App Router kullanan projede React Server Components uzaktan kod çalıştırma açığını (CVE-2025-55182) `npm audit` ile denetle; etkileniyorsa aynı ana sürümün yamalı sürümüne geçmek kritiktir.
- Sunucu bileşeninden istemci bileşenine verilen bütün alanlar tarayıcıya gider. `user` nesnesinin tamamını geçirme.
- `NEXT_PUBLIC_` değerleri herkese açıktır. Gizli kullanan modüle `import 'server-only'`.
- `images.remotePatterns` için `hostname: '**'` sunucuyu açık proxy yapar.
- Kullanıcıya özel veri paylaşılan önbelleğe girmemeli (`unstable_cache`, `use cache`, `force-static`): anahtarda kullanıcı kimliği olmalı.

## Kriptografi

Yerleşik `node:crypto` çoğu iş için yeter:

```js
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashPassword(pw) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(pw, salt, 64).toString('hex')}`;
}
export function verifyPassword(pw, stored) {
  const [alg, salt, hash] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(pw, Buffer.from(salt, 'hex'), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
```

`timingSafeEqual` farklı uzunlukta hata fırlatır; önce uzunluğu karşılaştır. İstek yolunda yoğun trafik varsa eşzamansız `scrypt` kullan. Projede bcrypt/argon2 varsa onu kullan.

`jsonwebtoken`: `jwt.verify(token, secret, { algorithms: ['HS256'] })`.

## Diğer

- `child_process.exec(\`...${x}\`)` yerine `execFile('komut', [x])`; `shell: true` aynı sorunu geri getirir.
- Prototip kirliliği: kullanıcı JSON'unu özyineli birleştirme (`lodash.merge`, elle yazılan `deepMerge`). `__proto__`, `constructor`, `prototype` anahtarlarını reddet.
- ReDoS: kullanıcı girdisinden `new RegExp(x)`; iç içe niceleyiciler (`(a+)+`).
- `path.join(base, x)` `..` parçalarını çözer ama temel dizinin dışına çıkmayı engellemez:

```js
const full = path.resolve(BASE, name);
if (!full.startsWith(BASE + path.sep)) return res.sendStatus(404); // BASE = path.resolve(...)
```
