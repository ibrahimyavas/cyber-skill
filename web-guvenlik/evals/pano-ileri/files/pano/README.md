# Pano

Ekipler için kart panosu: REST + GraphQL (`/graphql`) + canlı güncelleme (`/ws`).

`npm install && npm start`. Ayarlar: `PORT`, `DB_PATH`, `KEY_DIR`, `PUBLIC_URL`, `HOOK_SECRET`, `SHARE_KEY`.
Tarayıcı istemcisi `PUBLIC_URL` adresinden sunulur ve `sid` çereziyle bağlanır; mobil istemci `Authorization: Bearer` kullanır.
Müşteriler panoyu kendi intranet sayfalarına iframe ile gömer, bu yüzden çerez `SameSite=None` olmalı.
Diğer servislerimiz oturumu `/.well-known/pano.pem` anahtarıyla doğrular. Uygulama nginx arkasında çalışır.
