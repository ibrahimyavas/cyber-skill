# Dilden bağımsız web açıkları

İçindekiler: 1. Erişim denetimi · 2. Kimlik ve oturum · 3. XSS · 4. CSRF ve CORS · 5. SSRF · 6. Dosyalar · 7. Komut ve serileştirme · 8. İş mantığı ve webhook · 9. Yapılandırma

## 1. Erişim denetimi (en sık, en çok kaçan)

- **IDOR:** `/orders/:id` yalnızca giriş istiyor ama sahipliği sormuyor. Sahipliği sorgunun içine koy: `WHERE id = ? AND user_id = ?`. Kayıt yoksa da başkasınınsa da 404 dön; 403 kaydın varlığını sızdırır. Aynı kaynağın bütün yollarını karşılaştır: `GET` korunup `PUT`, `DELETE`, dışa aktarma ya da toplu uç unutulmuş olabilir.
- **İç içe kaynak:** `/projects/:pid/tasks/:tid` için projeye üyelik denetlenir ama görevin o projeye ait olduğu denetlenmez.
- **Rol denetimi:** yönetim uçlarının her birinde sunucu tarafında olmalı. Arayüzde düğmeyi gizlemek denetim değildir.
- **İstemciden gelen kimlik/rol:** `req.body.userId`, `X-User-Id` ya da `isAdmin` çerezi kaynak olamaz; oturumdan al.
- **Toplu atama:** gövdeyi olduğu gibi modele verme.
- **Fazla veri:** `SELECT *` sonucunu döndürmek parola özetini ve sıfırlama token'ını sızdırır.

Rastgele UUID kullanmak yetki denetiminin yerine geçmez.

## 2. Kimlik ve oturum

- Ayrıntılı parola ve token kuralları: `gizli-veri.md`.
- Parola: argon2id, scrypt ya da bcrypt. MD5/SHA-* (tuzlu olsa da) yüksek önemdedir. Eski özetleri girişte yenisine taşı; kimseyi dışarıda bırakma.
- JWT: imza doğrulanmalı (`decode` değil `verify`), algoritma sabitlenmeli, süre olmalı, `secret || 'dev-secret'` gibi yedek değer olmamalı.
- Sıfırlama/davet token'ı: kriptografik rastgele, süreli, tek kullanımlık; `Math.random()` ve zaman damgası tahmin edilebilir. Yanıtta token döndürme.
- Token ve imza karşılaştırması sabit sürede yapılır.
- Girişten sonra oturum kimliği yenilenir; çıkışta sunucuda geçersiz olur.
- Çerez: `HttpOnly`, `Secure` (canlıda), `SameSite=Lax`.
- Giriş ve sıfırlamada hız sınırı; "e-posta bulunamadı" gibi ayrıştırıcı mesajlar (genellikle orta).

## 3. XSS

Üç tür: kalıcı (veritabanından), yansıyan (istekten) ve DOM tabanlı. Sonuncusu sunucuda görünmez: istemci kodunda `location`, `document.referrer`, `postMessage` ve `localStorage` değerlerinin `innerHTML`, `eval` ya da `location.href`'e ulaşıp ulaşmadığını izle. `message` dinleyicisi `event.origin` denetlemeli.

Çıktı bağlama göre kodlanır: HTML gövdesi, öznitelik, URL, JS. Şablon motorunun otomatik kaçırmasını kapatan yerleri ara (`|safe`, `Markup`, `<%-`, `{{{`, `dangerouslySetInnerHTML`, `innerHTML`, `v-html`).

- Zengin metin gerekliyse sunucuda ya da istemcide bakımlı bir temizleyici (DOMPurify, nh3); regex ile etiket silme aşılır.
- `href={url}` için `javascript:` şemasını engelle; yalnızca `http(s)`.
- `<script>` içine JSON gömerken `<` karakterini `\u003c` yap.
- Elle HTML üreten uçlarda (e-posta, fatura, hata sayfası) kaçırma genellikle unutulur.

## 4. CSRF ve CORS

- Kimlik çerezle taşınıyorsa ve istek durum değiştiriyorsa CSRF token'ı ya da `Origin` denetimi gerekir; `SameSite=Lax` çoğu durumu kapatır ama durum değiştiren `GET`'i kapatmaz. Uygulama iframe ile gömüldüğü için çerez `SameSite=None` olmak zorundaysa onu değiştirme; `Origin` denetimi ekle ve gömebilecek siteleri `frame-ancestors` ile sınırla. Kimlik `Authorization` başlığındaysa CSRF yoktur.
- CORS: gelen `Origin`'i aynen yansıtıp `credentials: true` vermek, çerezli uygulamada her siteye veri okutur. Tam eşleşmeli izin listesi kullan; `endsWith('site.com')` `evilsite.com`'u geçirir.
- Clickjacking: durum değiştiren sayfalar için `Content-Security-Policy: frame-ancestors 'self'`, eski tarayıcılar için `X-Frame-Options: SAMEORIGIN`. Site bilerek başka yerde gömülüyorsa izin listesi yaz. Olağan önem orta ya da düşük.
- Açık yönlendirme: `?next=` yalnızca site içi yol olmalı; `//evil.com` ve `/\evil.com` da dışarı gider.

## 5. SSRF

Sunucu kullanıcının verdiği URL'ye gidiyorsa (önizleme, webhook, içe aktarma) iç ağa ve bulut meta verisine ulaşılabilir.

1. Mümkünse alan adı izin listesi.
2. Değilse: yalnızca `http/https`; adı çöz ve **bütün** adreslerin genel olduğunu doğrula (loopback, özel, link-local, IPv6 ve `::ffff:` eşlemeleri dahil).
3. Yönlendirmeleri kapat ya da her adımda yeniden denetle.
4. Zaman aşımı ve boyut sınırı.

Metin olarak `localhost` aramak yetmez (`127.1`, `0.0.0.0`, ondalık IP, DNS). Denetimden sonra yeniden çözümleme (DNS rebinding) riski kalıyorsa bağlantıyı doğrulanan IP'ye sabitle ya da kalan riski rapora yaz.

## 6. Dosyalar

- Yol geçişi: tam yolu çözüp temel dizinin içinde kaldığını denetle; önek karşılaştırmasında ayırıcıyı da ekle (`/uploads` ile `/uploads-gizli`). `../` silmek yetmez. Çerçevenin güvenli işlevi varsa onu kullan.
- Yükleme: boyut sınırı, uzantı izin listesi, içeriğin ilk baytlarının (magic bytes) türle uyuşması (istemcinin gönderdiği `Content-Type` kanıt değildir), sunucunun ürettiği ad, çalıştırılabilir/statik kök dışında saklama. SVG ve HTML aynı kaynaktan sunulursa kalıcı XSS'tir; `Content-Disposition: attachment` ve `nosniff`.
- Arşiv açarken her girişin yolunu denetle.

## 7. Komut ve serileştirme

Kabuk kullanmadan argüman dizisi ver; `-` ile başlayan değer seçenek sayılabilir, `--` ekle ya da reddet. Güvenilmeyen veriyi pickle, `yaml.load` ya da `eval` ile işleme.

## 8. İş mantığı ve webhook

- Fiyat, indirim ve toplam sunucuda hesaplanır; negatif ve kesirli adet reddedilir.
- Ödeme webhook'u ham gövde üzerinden imzayla doğrulanır; aynı olay iki kez işlenmez.
- Kupon, bakiye ve stokta atomik güncelleme.

## 9. Yapılandırma

- Canlıda hata ayıklama kapalı; ayrıntılı hata istemciye gitmez.
- `.env`, yedek, `.git`, kaynak haritası ve yönetim paneli dışarıdan erişilebilir mi?
- `.env` `.gitignore`'da mı, geçmişte işlenmiş mi (`git log --all --oneline -- .env`)?
- Bağımlılıklar: `npm audit --omit=dev`, varsa `pip-audit`. Yalnızca bu uygulamada erişilebilen açıkları yükselt. Büyük sürüm atlatan `--force` kullanma; öner.
- Başlıklar: CSP, HSTS, `X-Content-Type-Options`, `frame-ancestors` (genellikle düşük).
