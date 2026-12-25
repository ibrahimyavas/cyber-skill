# web-guvenlik

Web uygulamalarında ve SQL katmanında güvenlik açıklarını bulan, ciddi olanları kapatan ve kapandığını yerel testle gösteren bir [Claude Code](https://claude.com/claude-code) skill'i.

Öncelikli teknolojiler: Node.js/TypeScript (Express, Next.js, Prisma, Supabase) ve Python (Flask, Django, FastAPI, SQLAlchemy). SQL ve genel web kuralları başka dillerde de geçerlidir.

> [!WARNING]
> `web-guvenlik/evals/` altındaki uygulamalar **bilerek açıklı** yazılmış test örnekleridir. Yayına almayın, kodlarını gerçek projede kullanmayın. İçlerindeki kullanıcılar ve parolalar uydurmadır.

## Kurulum

macOS / Linux:

```bash
git clone https://github.com/ibrahimyavas/cyber-skill.git
mkdir -p ~/.claude/skills
cp -r cyber-skill/web-guvenlik ~/.claude/skills/
```

Windows (PowerShell):

```powershell
git clone https://github.com/ibrahimyavas/cyber-skill.git
New-Item -ItemType Directory -Force "$HOME\.claude\skills"
Copy-Item -Recurse cyber-skill\web-guvenlik "$HOME\.claude\skills\"
```

Test örneklerini kurmak istemiyorsanız kopyaladığınız klasördeki `evals/` dizinini silebilirsiniz. Hazır paket: [`paket/web-guvenlik.skill`](paket/web-guvenlik.skill). Tarama betiği için Python 3.9 veya üstü gerekir; ek paket gerekmez.

## Kullanım

Projenizin klasöründe Claude Code'u açın ve şunlardan birini yazın:

- `/web-guvenlik`
- "Bu projede güvenlik açığı var mı, bul ve kapat"
- "Yayına almadan önce güvenlik kontrolü yap, sadece rapor ver"

Skill kodunuzu değiştirir. Önce commit atın ya da yedek alın.

## Nasıl çalışır

1. Giriş noktalarını ve şüpheli satırları listeler.
2. Her giriş noktasında kimlik, sahiplik ve girdi denetimine bakar, yanlış alarmları eler.
3. Mümkünse açığı yerelde, geçici veritabanıyla gösteren bir test yazar.
4. **Kritik ve yüksek** açıkları kapatır. **Orta ve düşük** olanları önerisiyle birlikte raporlar.
5. Testleri yeniden çalıştırır, projeye `GUVENLIK-RAPORU.md` yazar.

Canlı adreslere deneme isteği atmaz, uzak veritabanında migration çalıştırmaz, commit yapmaz. Anahtar yenileme gibi işleri raporda size bırakır.

## Kapsam

| Dosya | Konu |
|---|---|
| [sql.md](web-guvenlik/references/sql.md) | SQL/NoSQL enjeksiyonu, ORM tuzakları, RLS, saklı yordamlar |
| [web.md](web-guvenlik/references/web.md) | Erişim denetimi, oturum, XSS, CSRF, CORS, SSRF, dosyalar |
| [gizli-veri.md](web-guvenlik/references/gizli-veri.md) | Parola saklama, token, kişisel ve ödeme verisi |
| [isletim-kurallari.md](web-guvenlik/references/isletim-kurallari.md) | Giriş ve oturum, günlük, yedek, yayın ve bağımlılıklar |
| [ileri-saldirilar.md](web-guvenlik/references/ileri-saldirilar.md) | JWT, SAML/OAuth, 2FA, GraphQL, WebSocket, önbellek, XXE, SSTI |
| [node.md](web-guvenlik/references/node.md), [python.md](web-guvenlik/references/python.md) | Dile özgü kurallar |

Tarama betiği tek başına da çalışır; çıktısı bulgu değil, incelenecek aday listesidir:

```bash
python web-guvenlik/scripts/scan.py <proje-dizini>
```

## Test sonuçları

Beş küçük açıklı projede, skill'li ve skill'siz birer çalıştırma yapıldı.

| | Skill'li | Skill'siz |
|---|---|---|
| Geçen ölçüt | 82/82 | 80/82 |

İki sürüm de bütün saldırı denetimlerini geçti. Skill'siz sürümün kaldığı iki ölçüt, projede kalıcı güvenlik testi bırakmamasıydı. Yani skill bu örneklerde daha fazla açık kapatmadı; farkı düzenli rapor, kalıcı test ve kontrol listesi oldu, karşılığında daha çok süre ve token harcadı. Büyük projelerde ölçülmedi. Bazı kurallar ilgili çalıştırmalardan sonra eklendi.

## Sınırlar

Bu skill profesyonel bir sızma testinin yerini tutmaz ve temiz rapor "uygulama güvenli" demek değildir. Yalnızca kendi projelerinizde ya da test izniniz olan kodda kullanın.
