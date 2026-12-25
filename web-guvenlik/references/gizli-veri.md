# Parola ve gizli veri kuralları

Her projede tek tek denetlenecek temel kurallar. İhlalin önemini SKILL.md'deki tabloya göre ver; "Önem" sütunu olağan durumdur.

İçindekiler: 1. Parolalar · 2. Token ve anahtarlar · 3. Kişisel ve ödeme verisi · 4. Tarayıcı tarafı · 5. Var olan veriyi taşıma

## 1. Parolalar

| Kural | İhlalin önemi |
|---|---|
| Parolanın kendisi hiçbir yerde saklanmaz: veritabanı, dosya, önbellek, oturum, kuyruk, yedek. Yalnızca özeti (hash) saklanır. | Kritik/Yüksek |
| Özet argon2id, scrypt ya da bcrypt ile, her parola için ayrı tuzla alınır. MD5, SHA-1, SHA-256 hızlı olduğu için uygun değildir. | Yüksek |
| Parola şifrelenmez (AES vb.), özetlenir. Geri çözülebilen parola, anahtarla birlikte sızar. | Yüksek |
| Özetleme **sunucuda** yapılır. Yalnızca tarayıcıda özetlenirse özetin kendisi parola yerine geçer. | Yüksek |
| Parola ve özeti günlüğe, hata izleme aracına, analitiğe ya da API yanıtına girmez. İstek gövdesini olduğu gibi yazan günlükler en sık nedendir. | Yüksek |
| Parola URL'de taşınmaz, e-postayla gönderilmez. "Parolamı unuttum" eski parolayı değil tek kullanımlık bağlantı gönderir. | Yüksek |
| Karşılaştırma kütüphanenin `verify` işleviyle yapılır; SQL'de `WHERE password = ?` ya da `==` ile değil. | Bağlama göre |
| Canlıda yalnızca HTTPS. | Yüksek |
| En az 8, tercihen 12 karakter; üst sınır en az 64. Zorunlu sembol yerine sızmış parola denetimi öner. | Orta |

bcrypt 72 bayttan sonrasını yok sayar; uzun parolayı sessizce kesmek yerine reddet ya da argon2id/scrypt kullan.

Supabase Auth, Auth0, Firebase gibi bir hizmet varsa parolayı o yönetir: ayrıca kendi tablosunda parola sütunu tutan kod varsa kaldırılması gerekir. Kendi özetleme kodunu yazma; örnekler `node.md` ve `python.md` içinde.

## 2. Token ve anahtarlar

- Sıfırlama, davet ve "beni hatırla" token'ları ile kullanıcıya verilen API anahtarları veritabanında özetlenmiş durur. Rastgele ve uzun (en az 128 bit) oldukları için burada SHA-256 yeterlidir; bu, parola kuralının istisnasıdır, yanlış alarm verme.
- Kullanıcıya API anahtarı yalnızca oluşturulduğunda gösterilir; sonra tanımak için son 4 karakteri tutulur.
- Uygulamanın kendi anahtarları kodda, depoda, Docker imajında ya da istemci paketinde bulunmaz; ortam değişkeni ya da gizli değer yöneticisinden gelir. Depoda yalnızca değersiz `.env.example` durur.
- Geri okunması gereken üçüncü taraf token'ları (OAuth yenileme token'ı gibi) özetlenemez: AES-256-GCM ile, her kayıtta yeni nonce kullanılarak şifrelenir ve anahtar veritabanından ayrı tutulur.

## 3. Kişisel ve ödeme verisi

- **Gerekmeyeni toplama ve saklama.** Tutulmayan veri sızmaz. Kullanılmayan TC kimlik no, doğum tarihi gibi sütunları bildir; silme kararı kullanıcınındır.
- Kart numarası ve CVV sunucudan geçmez, saklanmaz; ödeme sağlayıcısının formu ve token'ı kullanılır. CVV'yi şifreli de olsa saklamak yasaktır (PCI DSS). Bulursan kritik say.
- TC kimlik no, IBAN, sağlık verisi gibi alanlar gerekliyse alan düzeyinde şifrelenir, listelerde maskelenir. Kısa ve tahmin edilebilir değerleri düz özetlemek korumaz; arama gerekiyorsa gizli anahtarlı HMAC kullanılır.
- API yanıtları alanları açıkça seçer; `SELECT *` sonucu dönmez.
- Günlüklerde parola, token, `Authorization`, `Cookie` ve kart alanları maskelenir.
- Hukuki uygunluk (KVKK/GDPR) hakkında hüküm verme; ilgili veri türünü bildir ve uzmana danışmasını öner.

## 4. Tarayıcı tarafı

- `localStorage`/`sessionStorage` içinde parola asla, uzun ömürlü oturum token'ı da mümkünse durmaz: XSS bunları okur. Tercih `HttpOnly` çerezdir. Bunu değiştirmek kimlik doğrulama akışını değiştirir ve CSRF koruması gerektirir; tek başına orta bulgudur, raporla.
- İstemci paketine giren her değer herkese açıktır (`NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`).
- Yetki ve fiyat kararı istemcide verilmez.

## 5. Var olan veriyi taşıma

- **Düz metin parola:** beklemeden toplu dönüştür; her satırı özetleyen, yeniden çalıştırılabilir bir betik yaz. Betiği yalnızca geçici kopyada dene, gerçek veritabanında kullanıcı çalıştırsın.
- **Zayıf özet (MD5/SHA):** girişte doğrulayıp yükselt. Hiç girmeyenler için eski özeti scrypt/argon2id ile sarmayı (`scrypt(md5(parola))`) ya da parola sıfırlatmayı öner.
- Düz metin eski yedeklerde ve günlüklerde de kalır; kullanıcıya bunları temizlemesini, veritabanı sızmış olabilirse parolaları sıfırlatmasını söyle.
