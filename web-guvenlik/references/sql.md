# SQL ve veritabanı katmanı

İçindekiler: 1. Enjeksiyon · 2. Parametrelenemeyen yerler · 3. Sessiz tuzaklar · 4. NoSQL · 5. Postgres/Supabase RLS · 6. Saklı yordamlar · 7. Yetki ve yapılandırma

## 1. Enjeksiyon

Kural: SQL metni sabit, değerler ayrı gider. Birleştirme, `${}`, f-string, `%` ve `.format()` ile değer koymak açıktır.

| Kütüphane | Tehlikeli | Güvenli |
|---|---|---|
| pg | `query("... '" + x + "'")` | `query("... $1", [x])` |
| mysql2 | `query(\`... ${x}\`)` | `execute("... ?", [x])` |
| better-sqlite3, node:sqlite | `prepare(\`... ${x}\`)`, `exec(...)` | `prepare("... ?").get(x)` |
| Prisma | `$queryRawUnsafe`, `$executeRawUnsafe`, `Prisma.raw(x)` | `` $queryRaw`... ${x}` `` (etiketli şablon) |
| Drizzle | `sql.raw(x)` | `` sql`... ${x}` `` |
| Knex | `raw("... " + x)`, `whereRaw(\`${x}\`)` | `raw("... ?", [x])`, sütun için `??` |
| Sequelize | `query(\`${x}\`)`, `literal(x)` | `replacements` / `bind` |
| TypeORM | `where(\`u.id = ${x}\`)` | `where("u.id = :id", { id: x })` |
| sqlite3, psycopg | `execute(f"... {x}")` | `execute("... ?", (x,))`, psycopg'de `%s` |
| SQLAlchemy | `text(f"... {x}")` | `text("... :x")` + `{"x": x}` |
| Django | `.raw(f"")`, `.extra()`, `RawSQL(f"")` | ORM ya da `params=[x]` |

Etiketli şablon (`` sql`${x}` ``) ile düz şablon (`` sql(`${x}`) ``) göze aynı görünür; ilki güvenli, ikincisi değildir. Bir sorgunun `prepare` ile başlaması da onu güvenli yapmaz: metin önceden birleştirilmiş olabilir.

**Sonuç ekranda görünmese de açıktır.** Aynı kök neden farklı biçimlerde sömürülür: hata mesajı ya da `UNION` ile doğrudan okuma, doğru/yanlış yanıt farkı (boolean tabanlı kör), yanıt süresi (zaman tabanlı kör). "Yanıtta veri dönmüyor" ya da "hatayı gizledik" gerekçesiyle önemi düşürme; hepsinin çözümü parametreli sorgudur. Yerel kanıt için iki koşulun farklı sonuç vermesi yeter.

**İkinci dereceden:** değer güvenle kaydedilir, sonra veritabanından okunup başka sorguya yapıştırılır (rapor, dışa aktarma, zamanlanmış iş). Kaynağı "bizim veritabanımız" diye temize çıkarma.

## 2. Parametrelenemeyen yerler

Tablo/sütun adı ve `ASC/DESC` parametre olamaz. Kara liste yerine eşleme kullan:

```js
const SORT = { fiyat: 'price', tarih: 'created_at' };
const col = Object.hasOwn(SORT, req.query.sort) ? SORT[req.query.sort] : 'created_at';
const dir = req.query.dir === 'asc' ? 'ASC' : 'DESC';
```

`Object.hasOwn` olmadan `SORT["constructor"]` gibi kalıtsal anahtarlar geçer. `LIMIT/OFFSET` sayıya çevrilip üst sınırla kısıtlanmalı.

`IN (...)`: her değer için yer tutucu üret, Postgres'te `= ANY($1)`. Boş liste durumunu ayrıca ele al.
`LIKE`: değeri parametrele; `%` ve `_` için `ESCAPE` yalnızca sonuç kümesinin genişlemesi sorunsa gerekir.

## 3. Sessiz tuzaklar

- **mysql2 `query()` ve nesneler:** `?` yerine `{"password": 1}` gelirse `` `password` = 1 `` diye açılır ve giriş atlanabilir. `execute()` kullan ya da türü denetle (`typeof x === 'string'`).
- **ORM filtre enjeksiyonu:** `findFirst({ where: { token: req.body.token } })` içine `{ "not": "" }` gönderilebilir. Django'da `filter(**request.GET.dict())` aynı sorundur. Önce şema doğrulaması (zod, pydantic).
- **Boş koşul:** Prisma'da `where: { id: undefined }` koşulu yok sayar; `deleteMany` tüm tabloyu siler.
- **Toplu atama:** `create({ data: req.body })`, `Model(**request.json)` ile kullanıcı `role`, `is_admin`, `user_id` yazabilir. Alanları tek tek seç.
- **Yarış durumu:** bakiye/kupon için önce `SELECT` sonra `UPDATE` yerine `UPDATE ... SET x = x - ? WHERE id = ? AND x >= ?` ve etkilenen satır sayısı.

## 4. NoSQL

Mongo'da `{ email: req.body.email }` içine `{"$ne": null}` gelebilir. Türü doğrula ya da `{ $eq: String(x) }`. `$where` ve kullanıcıdan gelen aggregation aşamalarını kaldır.

## 5. Postgres/Supabase RLS

Supabase'de `anon` anahtarı herkese açıktır; veriyi koruyan tek şey RLS'dir. Migration'ları sırayla okuyup **son durumu** çıkar, sonra her tablo için bak:

- `public` şemasındaki her tabloda `ENABLE ROW LEVEL SECURITY` var mı? Yoksa kritik.
- Politika `USING (true)` mu? Herkese açık olması amaçlanan veri (yayındaki ürünler) dışında açıktır. Rol belirtilmemişse `anon` dahil herkese uygulanır.
- `INSERT` politikasında `WITH CHECK (auth.uid() = user_id)` olmalı. `UPDATE`'te `WITH CHECK` yazılmazsa Postgres `USING` ifadesini uygular; yazılmış ve `true` ise kullanıcı satırı başkasına devredebilir.
- **Ayrıcalık sütunları:** "kendi profilini güncelle" politikası `role` ya da `credits` sütununu da değiştirtir. RLS satır düzeyindedir. Çözüm: `REVOKE UPDATE ON profiles FROM anon, authenticated; GRANT UPDATE (display_name, avatar_url) ON profiles TO authenticated;`. Tablo düzeyinde yetki dururken yalnızca sütunu `REVOKE` etmek etkisizdir. Aynı sorun `INSERT` için de geçerli.
- Politikada `user_metadata` kullanılmamalı; kullanıcı kendisi değiştirebilir. `app_metadata` ya da ayrı bir rol tablosu kullan.
- **View'lar** sahibinin yetkisiyle çalışır ve RLS'yi atlar: `CREATE VIEW ... WITH (security_invoker = true)` (PG15+).
- Politika kendi tablosunu sorgularsa sonsuz özyineleme hatası verir; rol denetimini `SECURITY DEFINER` bir yardımcıya al.
- `storage.objects` politikaları da kontrol edilir.
- `service_role` anahtarı RLS'yi atlar: istemci paketinde ya da `NEXT_PUBLIC_` altında bulunması kritik. Sunucuda kullanıldığı her yerde sahiplik denetimi elle yapılmalı.
- Sunucuda `getSession()` sonucuna güvenme; kullanıcıyı `getUser()` ya da `getClaims()` ile doğrula.
- `.or(\`name.ilike.%${q}%\`)` süzgeç metnine enjeksiyondur; virgül ve parantezle yeni koşul eklenir. Ayrı `.ilike()` çağrısı ya da RPC kullan.

## 6. Saklı yordamlar

- `EXECUTE 'SELECT ... ' || x` enjeksiyondur: değer için `EXECUTE ... USING x`, ad için `format('%I', x)`. `format('%s', x)` güvenli değildir. SQL Server'da `EXEC(@sql)` yerine `sp_executesql` ve parametreler, adlar için `QUOTENAME`.
- `SECURITY DEFINER` işlev sahibinin yetkisiyle çalışır: `SET search_path = ''` ve şema adlı nesneler kullan, **işlevin içinde** `auth.uid()` denetle.
- Postgres'te yeni işlevi varsayılan olarak herkes (`PUBLIC`) çalıştırabilir; Supabase'de `public` şemasındaki işlev doğrudan RPC olur. `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated;` sonra yalnızca gerekene `GRANT`.
- Kullanıcı kimliğini parametreyle alan işlev (`p_user_id`) başkası adına çağrılabilir; kimliği `auth.uid()`'den al.

## 7. Yetki ve yapılandırma

- Uygulama hesabı `root`/`sa`/`postgres` olmamalı; yalnızca gereken tablolarda DML yetkisi.
- Bağlantı metni kodda ya da depoda olmamalı; uzak bağlantıda TLS doğrulaması kapatılmamalı (`rejectUnauthorized: false`).
- Ham veritabanı hatası istemciye dönmemeli.
- Tohum verisindeki varsayılan yönetici parolası canlıya gidiyor mu, bak.
