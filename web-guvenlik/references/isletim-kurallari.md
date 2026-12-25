# Giriş, izleme, yedek ve yayın kuralları

Bu kuralların bir kısmı depoda görünmez (sunucu ayarı, yedek düzeni). Her kural için üç sonuçtan birini ver: **uygun**, **ihlal** ya da **koddan görülemiyor**. Görülemeyeni ihlal sayma; raporda kullanıcıya kısa bir kontrol sorusu olarak yaz. Eksik bir özelliği (iki adımlı doğrulama, uyarı sistemi) kendiliğinden kurma, öner.

Ölçeği gözet: tek kişilik hobi projesi ile ödeme alan uygulamadan aynı şeyi bekleme.

İçindekiler: 1. Giriş ve oturum · 2. Günlük ve izleme · 3. Yedek ve veritabanı · 4. Yayın ve bağımlılık

## 1. Giriş ve oturum

| Kural | Olağan önem |
|---|---|
| Giriş, kayıt, parola sıfırlama ve kod doğrulamada deneme sınırı var; hem hesap hem IP bazında. | Orta; kısa (4-6 haneli) kod sınırsız denenebiliyorsa Yüksek |
| Sınır, birden çok sunucu ya da serverless çalışıyorsa ortak depoda (Redis, veritabanı) tutulur; bellekteki sayaç orada işe yaramaz. | Orta |
| Hesabı kalıcı kilitleme yok; artan bekleme var. Kalıcı kilit, başkasının hesabını kilitlemeye yarar. | Düşük |
| Oturumun hem hareketsizlik hem mutlak süresi var. | Orta |
| Çıkış oturumu sunucuda geçersiz kılar. Durumsuz JWT'de bu yalnızca çerezi silmekle olmaz: kısa ömür ve iptal edilebilir yenileme token'ı ya da kullanıcıda `token_version` gerekir. | Orta |
| Parola değişince ve sıfırlanınca diğer bütün oturumlar kapanır. "Her cihazdan çık" önerilir. | Orta |
| Parola, e-posta ve iki adımlı doğrulama ayarı değişirken mevcut parola yeniden istenir. | Orta |
| E-posta değişikliği yeni adresten onaylanır, eski adrese haber verilir. | Orta |
| Yönetici hesaplarında iki adımlı doğrulama (TOTP ya da passkey) var. | Orta, öneri |
| TOTP sırrı şifreli, kurtarma kodları özetlenmiş saklanır; ikinci adım tamamlanmadan tam yetkili oturum verilmez. | Yüksek |
| OAuth girişinde `state`/PKCE denetlenir; hesap, yalnızca sağlayıcının **doğrulanmış** saydığı e-postayla eşleştirilir. | Yüksek |

## 2. Günlük ve izleme

- Kaydedilecek olaylar: başarılı/başarısız giriş, parola ve e-posta değişikliği, rol değişikliği, yetki reddi, yönetici işlemleri, toplu dışa aktarma ve silme.
- Her kayıtta zaman (UTC), kullanıcı kimliği, işlem, hedef, IP ve sonuç bulunur. Parola, token ve kart verisi bulunmaz (`gizli-veri.md`).
- Kullanıcı girdisi yapılandırılmış alan (JSON) olarak yazılır; düz metne eklenirse satır sonu ile sahte kayıt üretilebilir. Günlüğü HTML'de gösteren panel çıktıyı kaçırmalıdır.
- Günlük dosyaları web kökünde durmaz, erişimi sınırlıdır; uygulama hesabı denetim kaydını silemez.
- Saklama süresi bellidir ve eski kayıtlar silinir. IP adresi de kişisel veri olabilir; süre için hukuki hüküm verme.
- Uyarı önerilen durumlar: kısa sürede çok sayıda başarısız giriş, yeni yönetici, olağandışı dışa aktarma, 500 hatalarında artış.

Günlük eksikliği genellikle düşük ya da ortadır; tek başına sömürülmez ama bir saldırı sonrasında ne olduğunu öğrenmeyi engeller.

## 3. Yedek ve veritabanı

- Otomatik yedek var; en az bir kopya farklı hesap ya da sağlayıcıda. Uygulamanın yetkisiyle silinebilen yedek, uygulama ele geçirilince kaybolur.
- Yedek şifrelidir ve anahtarı yanında durmaz.
- **Geri yükleme denenmiştir.** Denenmemiş yedek var sayılmaz. Deneme boş bir ortamda yapılır, canlının üzerine değil.
- Yedek ve döküm dosyaları (`*.sql`, `*.dump`, `*.bak`, `*.db`) depoda ve web kökünde bulunmaz. Gerçek kullanıcı verisi içeren döküm kritik/yüksek; dosyayı silmek git geçmişinden kaldırmaz, bunu söyle.
- Uygulama hesabı süper kullanıcı ve tablo sahibi değildir; yalnızca gereken tablolarda gereken yetkiler. Migration ayrı hesapla çalışır. Rapor/okuma işleri salt okunur hesapla.
- Veritabanı portu internete açık değildir. Docker'da `"5432:5432"` bütün arayüzleri dinler ve Linux'ta `ufw` kurallarını atlayabilir: port yayınlama ya da `127.0.0.1:5432:5432` yaz.
- Uzak bağlantıda sertifikası doğrulanan TLS; varsayılan parola yok.
- Geliştirme ve test ortamında canlı veri kopyası yerine sahte ya da anonimleştirilmiş veri.

## 4. Yayın ve bağımlılık

- HTTPS zorunlu, HTTP yönlendirilir. HSTS'yi kısa süreyle başlat; `includeSubDomains` ve `preload` geri alması zor kararlardır, kullanıcıya bırak.
- Başlıklar: `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `frame-ancestors`, CSP. CSP siteyi bozabilir; önce `Content-Security-Policy-Report-Only` öner.
- Canlıda hata ayıklama, ayrıntılı hata, API belge sayfası ve örnek/test uçları kapalı ya da korumalı. Geliştirme sunucusu (`flask run`, `next dev`, `runserver`) canlıda kullanılmaz.
- Kilit dosyası depodadır; CI `npm ci` ya da sabitlenmiş gereksinimlerle kurar.
- `npm audit --omit=dev` / `pip-audit` çalıştır. Önemi paketin puanına göre değil, açık işlevin bu uygulamada erişilebilir olmasına göre ver. Yama ve küçük sürüm yükseltmesi testlerden geçerse yapılabilir; ana sürüm yükseltmesini öner.
- Yeni bağımlılık eklerken adın doğru paket olduğunu denetle; benzer adlı sahte paketler yaygındır.
- CI: gizli anahtar taraması (gitleaks gibi) ve bağımlılık denetimi; iş akışında en az yetki (`permissions: contents: read`), üçüncü taraf action'lar tam commit SHA'sına sabit. `pull_request_target` ile dışarıdan gelen kodu çalıştırmak gizli değerleri sızdırır: Yüksek.
- `${{ github.event... }}` değeri `run:` içine doğrudan yazılmaz (komut enjeksiyonu); `env:` üzerinden verilir.
- Docker: root olmayan kullanıcı; `.dockerignore` içinde `.env` ve `.git`; gizli değer `ARG`/`ENV` ile imaja yazılmaz.
- CI/CD, barındırma ve alan adı hesaplarında iki adımlı doğrulama (koddan görülemez, sor).
