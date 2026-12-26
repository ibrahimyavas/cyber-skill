# web-guvenlik

Web uygulamalarında ve SQL katmanında güvenlik açıklarını bulan, ciddi olanları kapatan ve kapandığını yerel testle gösteren bir yapay zekâ skill'i. **Claude Code**, **ChatGPT / Codex**, **Gemini CLI** ve **Antigravity** aynı `SKILL.md` klasörünü kullanır; skill desteği olmayan ChatGPT ve Gemini web hesapları için ayrı bir talimat dosyası vardır.

Öncelikli teknolojiler: Node.js/TypeScript (Express, Next.js, Prisma, Supabase) ve Python (Flask, Django, FastAPI, SQLAlchemy). SQL ve genel web kuralları başka dillerde de geçerlidir.

> [!WARNING]
> `web-guvenlik/evals/` altındaki uygulamalar **bilerek açıklı** yazılmış test örnekleridir. Yayına almayın, kodlarını gerçek projede kullanmayın. İçlerindeki kullanıcılar ve parolalar uydurmadır.

## Kurulum

Önce depoyu indirin:

```bash
git clone https://github.com/ibrahimyavas/cyber-skill.git
```

Sonra `web-guvenlik` klasörünü kullandığınız aracın skill dizinine kopyalayın:

| Araç | Bütün projeler için | Tek proje için |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `.claude/skills/` |
| Codex (CLI, IDE) | `~/.agents/skills/` | `.agents/skills/` |
| Gemini CLI | `~/.agents/skills/` | `.agents/skills/` |
| Antigravity CLI | `~/.agents/skills/` | `.agents/skills/` |
| Antigravity IDE | `~/.gemini/config/skills/` | `.agents/skills/` |

Örnek, `~/.agents/skills/` için (diğerlerinde yalnızca yolu değiştirin):

```bash
# macOS / Linux
mkdir -p ~/.agents/skills
cp -r cyber-skill/web-guvenlik ~/.agents/skills/
```

```powershell
# Windows
New-Item -ItemType Directory -Force "$HOME\.agents\skills"
Copy-Item -Recurse cyber-skill\web-guvenlik "$HOME\.agents\skills\"
```

Gemini CLI depodan doğrudan da kurabilir:

```bash
gemini skills install https://github.com/ibrahimyavas/cyber-skill.git --path web-guvenlik
```

Test örneklerini istemiyorsanız kopyaladığınız klasördeki `evals/` dizinini silebilirsiniz. Tarama betiği için Python 3.9 veya üstü gerekir; ek paket gerekmez.

### ChatGPT web

- **Business, Enterprise, Edu, Healthcare:** Kenar çubuğunda Plugins → Skills → Add → Upload from your computer yolundan [`paket/web-guvenlik.zip`](paket/web-guvenlik.zip) dosyasını yükleyin. Yöneticinizin skill yüklemeye izin vermiş olması gerekir. Sohbette `@` ile seçin.
- **Diğer hesaplar:** Özel GPT oluşturabiliyorsanız [`sohbet/talimat.md`](sohbet/talimat.md) içeriğini Instructions alanına yapıştırın, [`web-guvenlik/references/`](web-guvenlik/references/) içindeki 7 dosyayı Knowledge bölümüne yükleyin.

### Gemini web

Yeni bir Gem oluşturun, [`sohbet/talimat.md`](sohbet/talimat.md) içeriğini talimat alanına yapıştırın ve [`web-guvenlik/references/`](web-guvenlik/references/) içindeki 7 dosyayı bilgi olarak ekleyin.

> Özel GPT ve Gem sürümü yalnızca verdiğiniz kodu inceler ve düzeltme önerir. Projenizi kendisi gezmez, testleri sizin çalıştırmanız gerekir. Kod yapıştırmadan önce gerçek anahtarları ve kişisel verileri çıkarın.

## Kullanım

Projenizin klasöründe aracı açın ve skill'i adıyla çağırın:

| Araç | Çağırma |
|---|---|
| Claude Code, Antigravity CLI | `/web-guvenlik` |
| Codex | `$web-guvenlik` |
| ChatGPT web | `@` ile seçin |
| Gemini CLI, Antigravity IDE | "web-guvenlik skill'ini kullan" yazın |

Yanına isteğinizi ekleyebilirsiniz: "Bu projede güvenlik açığı var mı, bul ve kapat" ya da "Yayına almadan önce kontrol et, sadece rapor ver". Skill görünmüyorsa Gemini CLI ve Antigravity CLI'da `/skills reload` yazın, diğerlerinde aracı yeniden başlatın.

- **Gemini CLI, tek proje kurulumu:** Klasör güvenilir olarak işaretlenmediyse `.agents/skills/` okunmaz. Gemini CLI klasöre güvenip güvenmediğinizi sorduğunda onaylayın.
- **Codex:** Modele varsayılan olarak yalnızca skill'in adı gösterilir, açıklaması gösterilmez. Kendiliğinden devreye girmesini beklemeyin, `$web-guvenlik` yazın.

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

Beş küçük açıklı projede, skill'li ve skill'siz birer çalıştırma yapıldı. Testler yalnızca **Claude** ile yapıldı; Codex CLI 0.180.0 (tek proje kurulumu) ve Gemini CLI 0.74.1 (tek proje, bütün projeler ve GitHub'dan kurulum) skill'i buluyor, ama bu araçlarda bir denetim çalıştırılmadı. ChatGPT web, Gemini web ve Antigravity adımları belgelere dayanıyor, denenmedi.

| | Skill'li | Skill'siz |
|---|---|---|
| Geçen ölçüt | 82/82 | 80/82 |

İki sürüm de bütün saldırı denetimlerini geçti. Skill'siz sürümün kaldığı iki ölçüt, projede kalıcı güvenlik testi bırakmamasıydı. Yani skill bu örneklerde daha fazla açık kapatmadı; farkı düzenli rapor, kalıcı test ve kontrol listesi oldu, karşılığında daha çok süre ve token harcadı. Büyük projelerde ölçülmedi. Bazı kurallar ilgili çalıştırmalardan sonra eklendi.

## Sınırlar

Bu skill profesyonel bir sızma testinin yerini tutmaz ve temiz rapor "uygulama güvenli" demek değildir. Yalnızca kendi projelerinizde ya da test izniniz olan kodda kullanın.
