# İleri seviye saldırılar

Çoğu yalnızca belirli bir teknoloji varsa anlamlıdır. Önce "Ne zaman bak" sütunuyla ele; projede olmayan teknolojiyi rapora doldurma, tek satırda "geçerli değil" yaz.

**Deneme sınırı:** hizmet durdurma (Rapid Reset, ReDoS, GraphQL yükü), istek kaçakçılığı ve önbellek zehirlenmesi canlıda ya da paylaşılan ortamda denenmez; başkalarını etkiler. Bunları sürüm, ayar ve kod üzerinden değerlendir. ReDoS'u yalnızca yerelde, düzenli ifadeyi tek başına ve süre sınırıyla ölç.

İçindekiler: 1. Kimlik ve hesap · 2. Token ve kripto · 3. Protokol ve önbellek · 4. Ayrıştırma ve kod

## 1. Kimlik ve hesap

| Saldırı | Ne zaman bak | Ara | Düzelt | Olağan önem |
|---|---|---|---|---|
| **Uzunluk kırpma (52 karakterli kullanıcı adı)** | bcrypt'e birleştirilmiş değer veriliyor; sütun sessizce kırpıyor | `bcrypt(id + kullanıcı + parola)`: bcrypt 72 bayttan sonrasını yok saydığı için uzun kullanıcı adında parola hiç denetlenmez (Okta, 2024). MySQL'de katı kip kapalıysa uzun ad kırpılıp başka hesapla çakışır. | bcrypt'e yalnızca parola ver, 72 baytı aşanı reddet; önbellek anahtarı için HMAC-SHA-256. Uzunluğu girişte denetle, `STRICT_TRANS_TABLES` açık, `UNIQUE` kısıt | Kritik |
| **Unicode ve büyük/küçük harf çakışması** | Kullanıcı adı ya da e-postayla hesap bulunuyor | Kayıt, giriş ve sıfırlama farklı normalleştiriyor: `ᴮᴵᴳ` ile `big` kayıtta farklı, sıfırlamada aynı (Spotify, 2013) | Aşağıdaki "Tek biçimli ad" | Kritik/Yüksek |
| **SAML atlatma** | SAML ile giriş | İmza hiç doğrulanmıyor ya da yalnızca yanıtın bir parçası doğrulanıp başka parça okunuyor (imza sarma); `Audience`, `Recipient`, `NotOnOrAfter`, `InResponseTo` denetimi yok | Kendi doğrulamanı yazma; bakımlı kütüphanenin güncel sürümü, hem yanıt hem onay imzası zorunlu, veriyi **doğrulanmış** düğümden oku, onay kimliğini tek kullanımlık yap | Kritik |
| **nOAuth / doğrulanmamış e-posta** | OAuth/OIDC ile giriş, özellikle çok kiracılı Microsoft Entra | Hesap `email` alanıyla eşleştiriliyor. Entra'da bu alan değiştirilebilir. | Kimlik `iss` + `sub` (Entra'da `tid` + `oid`). E-postayla otomatik birleştirme yok; `email_verified` doğruysa bile mevcut hesaba bağlamadan önce o hesapla giriş iste | Kritik |
| **2FA kodunun tekrar kullanılması** | TOTP ya da SMS/e-posta kodu | Doğrulamadan sonra kod ya da zaman adımı kaydedilmiyor | Son kullanılan zaman adımını sakla, eşit ya da eskisini reddet; tek sorguda atomik güncelle. SMS kodunu kullanınca sil. Deneme sınırı koy | Orta; başka zayıflıkla Yüksek |

**Tek biçimli ad:** normalleştirmeyi tek bir işlevde yap, kayıt, giriş, arama ve sıfırlamanın hepsinde onu kullan; sonucu `UNIQUE` bir sütunda sakla.

```js
export function canonicalName(raw) {
  const name = String(raw).normalize('NFKC').toLowerCase().normalize('NFKC');
  if (!/^[a-z0-9_.-]{3,32}$/.test(name)) throw new Error('Geçersiz kullanıcı adı');
  return name;
}
```

- Kullanıcı adında en güvenlisi yukarıdaki gibi ASCII izin listesidir; görünen ad serbest kalabilir. Türkçe `İ`, `ı` ve Kiril benzerleri böylece elenir. Var olan kullanıcı adları bu kurala uymuyorsa kimseyi dışarıda bırakma: önce çakışmaları listele, kararı kullanıcıya sor.
- `toLocaleLowerCase('tr')` kimlik karşılaştırmasında kullanılmaz: `I` harfi `ı` olur ve sonuç dile göre değişir.
- Sıfırlama bağlantısı formda yazılan adrese değil, **veritabanındaki** adrese gider; token kullanıcı adına değil hesap kimliğine bağlanır.
- Python'da karşılığı `unicodedata.normalize("NFKC", s).casefold()`.

## 2. Token ve kripto

| Saldırı | Ne zaman bak | Ara | Düzelt | Olağan önem |
|---|---|---|---|---|
| **JWT `alg` karışıklığı** | JWT | `none` kabulü; algoritmayı token'ın başlığından okumak; RS256 açık anahtarının HS256 sırrı gibi kullanılması; `kid`/`jku` değerinin dosya yolu, sorgu ya da URL olması; doğrulayıcının `tablo[başlık.alg]` ile seçilmesi (`constructor` gibi kalıtsal adlar imza denetimini atlatır) | Algoritmayı kodda sabitle (`algorithms: ['RS256']`), anahtar türünü algoritmaya bağla, `iss`/`aud`/`exp` denetle, `kid` için izin listesi | Kritik |
| **`Math.random()` token** | Token, kod, davet, dosya adı üretimi | `Math.random`, `Date.now()`, `random.*`, UUIDv1 | `crypto.randomBytes(32)`, `randomInt`; Python `secrets` | Kritik/Yüksek; güvenlikle ilgisiz kullanım bulgu değildir |
| **Zamanlama saldırısı** | Token, imza, API anahtarı karşılaştırması | `===`, `==`, `!==` ile gizli değer karşılaştırma. Var olmayan kullanıcıda özetleme yapılmaması da hesabı ele verir. | `timingSafeEqual` (önce uzunluk ya da iki tarafın SHA-256'sı), `hmac.compare_digest`; kullanıcı yoksa sahte özete karşı doğrula | Orta/Düşük |
| **Padding oracle** | Kendi şifreleme kodu, AES-CBC | `aes-*-cbc` ve MAC yok; dolgu hatası farklı mesaj ya da süre veriyor | AES-256-GCM, her mesajda yeni 12 baytlık nonce; bütün çözme hataları aynı yanıtı verir. Eski veriyi yeniden şifreleme planı yaz | Yüksek |

## 3. Protokol ve önbellek

| Saldırı | Ne zaman bak | Ara | Düzelt | Olağan önem |
|---|---|---|---|---|
| **HTTP/2 Rapid Reset** (CVE-2023-44487) | HTTP/2'yi uygulama ya da kendi proxy'n sonlandırıyor | `http2.createSecureServer`; eski Node, nginx, Envoy, Go sürümü. CDN sonlandırıyorsa genellikle orada çözülmüştür. | Yamalı sürüm (Node 18.18.2 / 20.8.1 ve sonrası), eşzamanlı akış ve bağlantı başına istek sınırı | Orta, sürüm eskiyse |
| **İstek kaçakçılığı** | Uygulamanın önünde proxy/CDN var | `insecureHTTPParser: true`, `--insecure-http-parser`; eski proxy; `Content-Length` ile `Transfer-Encoding`'i elle işleyen kod | Güvensiz ayrıştırıcıyı kapat, proxy ve çalışma ortamını güncelle, belirsiz isteği reddet, mümkünse arka uca da HTTP/2 | Yüksek |
| **Önbellek zehirlenmesi / aldatması** | CDN ya da paylaşılan önbellek | `Host`, `X-Forwarded-Host`, `X-Original-URL` yanıta (bağlantı, yönlendirme, script adresi) yazılıyor ama önbellek anahtarında yok; kişisel sayfa `public` önbelleğe giriyor; `/hesap/x.css` gibi yol önbelleğe alınıyor | Site adresini ayardan al, başlıktan değil; kişisel yanıta `Cache-Control: private, no-store`; yanıtı değiştiren başlığı `Vary`'ye/anahtara ekle | Yüksek |
| **Sahte IP başlığı** | IP'ye göre sınır, izin ya da kayıt | `req.headers['x-forwarded-for']` doğrudan okunuyor ya da ilk değer alınıyor; `trust proxy: true`; Flask'ta gereksiz `ProxyFix` | Yalnızca kendi proxy'nin eklediği değere güven (`trust proxy` için proxy sayısı ya da adresi), uygulama portu dışarıya kapalı. IP tek başına yetki sayılmaz | Orta; IP ile yönetici girişi veriliyorsa Kritik |
| **WebSocket ele geçirme (CSWSH)** | WebSocket ve çerezle kimlik | `new WebSocketServer(` / `upgrade` olayında `Origin` denetimi yok. CORS WebSocket'i korumaz; Socket.IO'nun `cors` ayarı da tek başına yetmez. | El sıkışmada `Origin` için tam eşleşmeli izin listesi (Socket.IO'da `allowRequest`), kimlik doğrulama, ayrıca **her mesajda** yetki denetimi | Yüksek |

**WebSocket çökmesi ve yükü:** Node `ws` kütüphanesinde bağlantıya `error` dinleyicisi eklenmezse tek bozuk paket süreci düşürür. Her bağlantıya, kimlik denetiminden **önce** `ws.on('error', ...)` ekle ve `maxPayload` ayarla. Girişsiz düşürülebiliyorsa Yüksek.

**Ara biletler:** 2FA bekleyen, e-posta onaylayan ya da paylaşım için üretilen token, oturum token'ıyla aynı anahtarla imzalanıyorsa oturum yerine geçebilir. Oturum doğrulaması token'ın amacını (`stage`, `aud`) denetlemeli; bunu ara bileti oturum gibi göndererek sına.

**Doğrulanmış deneme sınırı:** nginx istemcinin gönderdiği `X-Forwarded-For` değerini koruyup gerçek adresi **sona** ekler. Testte bunu taklit et (`sahte, gerçek`); yalnızca tek sahte değer göndermek yanlış sonuç verir.

`Host` başlığı parola sıfırlama bağlantısında kullanılıyorsa saldırgan token'ı kendi sitesine yönlendirebilir: Yüksek. Bağlantı adresini ayardan üret.

## 4. Ayrıştırma ve kod

| Saldırı | Ne zaman bak | Ara | Düzelt | Olağan önem |
|---|---|---|---|---|
| **GraphQL alias ve toplu istek** | GraphQL | Sınır HTTP isteği başına; tek istekte yüzlerce `login` alias'ı ya da dizi hâlinde sorgu geçiyor; derinlik/maliyet sınırı yok | Alias, derinlik ve maliyet sınırı; toplu isteği kapat ya da sınırla; giriş gibi işlemlerde sınırı çözücünün içinde hesap başına say. Yetkiyi her çözücüde denetle | Yüksek (giriş/kod denenebiliyorsa), değilse Orta |
| **ReDoS** | Kullanıcı girdisine düzenli ifade | İç içe ya da çakışan niceleyici (`(a+)+`, `(a\|a)*`), kullanıcıdan gelen desen | Deseni sadeleştir, girdi uzunluğunu önce sınırla, gerekirse RE2; kullanıcı desenini kaçır | Orta; girişsiz uçta Yüksek |
| **Prototip kirliliği** | JS'te özyineli birleştirme, yola göre atama (`set(obj, 'a.b', x)`) | Elle yazılmış `deepMerge`, eski `lodash`, sorgu dizgesinden nesne | `__proto__`, `constructor`, `prototype` anahtarlarını reddet; `Object.create(null)` ya da `Map`; önce şema doğrulaması | Yüksek |
| **Şablon enjeksiyonu (SSTI)** | Jinja, EJS, Handlebars, Pug, Nunjucks | Şablon **metnine** kullanıcı girdisi: `ejs.render(girdi)`, `Handlebars.compile(girdi)`, `render_template_string(f"...")`; EJS'te `res.render(ad, req.query)` seçenekleri de değiştirtir | Şablon sabit, değer değişken olarak verilir; `render` için alanları tek tek seç. Kullanıcı şablonu ürün özelliğiyse mantıksız şablon dili (Mustache) | Kritik |
| **XXE** | XML, SVG, DOCX/XLSX, SAML, RSS işleme | `libxmljs` `noent: true`, lxml `resolve_entities=True`/`load_dtd`, Java `DocumentBuilderFactory` varsayılanı | DTD ve dış varlıkları kapat (`defusedxml`; Java'da `disallow-doctype-decl`), ağ erişimi kapalı | Yüksek |
