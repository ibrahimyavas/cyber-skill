# Python

Sorgu kütüphaneleri için `sql.md`, genel açıklar için `web.md`.

## Flask

- `render_template_string(f"...{x}")` şablon enjeksiyonudur (sunucuda kod çalıştırma). Değeri değişken olarak ver: `render_template_string("... {{ x }}", x=x)`.
- Jinja otomatik kaçırması `.html/.htm/.xml/.xhtml/.svg` şablonlarında açıktır; `.txt`/`.j2` uzantısında ve elle kurulan `jinja2.Environment()` içinde kapalıdır. `|safe`, `Markup(x)` ve elle döndürülen `f"<h1>{x}</h1>"` kaçırmayı atlar. Tırnaksız öznitelik (`value={{ x }}`) da kaçar.
- `app.run(debug=True)` Werkzeug konsolunu açar; dışarıya açık bir adreste kritik.
- `SECRET_KEY` sabitse oturum çerezi imzalanıp herhangi bir kullanıcı olunabilir: kritik. Flask oturumu imzalıdır ama şifreli değildir; içine gizli veri koyma.
- `send_file(os.path.join(BASE, name))` yol geçişidir; ayrıca `os.path.join("/a", "/etc/x")` ilk parçayı atar. `send_from_directory(BASE, name)` kullan. Göreli dizin uygulama köküne göre çözülür.
- Dekoratör sırası: `@login_required`, `@app.route`'un **altında** olmalı; üstteyse uygulanmaz.
- Yüklemede `secure_filename`, boş sonucu denetle; `MAX_CONTENT_LENGTH`.
- CSRF koruması yerleşik değildir (Flask-WTF `CSRFProtect`).

## Django

- `python manage.py check --deploy` çalıştır (yerel ayarlarla).
- `DEBUG=True`, `ALLOWED_HOSTS=['*']`, sabit `SECRET_KEY`, `@csrf_exempt`.
- `Model.objects.get(pk=pk)` yerine `get_object_or_404(Model, pk=pk, owner=request.user)`.
- `ModelForm` / DRF serileştiricide `fields = '__all__'` ayrıcalık alanlarını yazdırır; açık liste ve `read_only_fields`.
- DRF: `DEFAULT_PERMISSION_CLASSES` tanımsızsa `AllowAny`'dir. `get_queryset` kullanıcıya göre süzülmeli.
- `mark_safe`, `|safe`, `{% autoescape off %}`; JSON için `json_script`.
- Kullanıcıdan gelen anahtarlarla `filter(**d)`, `order_by(x)`, `annotate(**d)`: ilişkili alanlar üzerinden veri sızdırır; anahtarları izin listesinden geçir.

## FastAPI

- Kimlik denetimi route başına `Depends` ile gelir; unutulanı bulmak için her `include_router` ve route'u karşılaştır. Router düzeyinde `dependencies=[Depends(current_user)]` tercih et.
- `response_model` yoksa ORM nesnesinin tüm alanları döner.
- Girdi modeli ile veritabanı modeli ayrı olmalı; `Model(**body.model_dump())` içinde ayrıcalık alanı varsa toplu atamadır.
- `CORSMiddleware(allow_origins=["*"], allow_credentials=True)` gelen kaynağı yansıtır; açık liste yaz.
- JWT: `jwt.decode(token, key, algorithms=["HS256"])`; `verify_signature: False` arama.

## Standart kütüphane

```python
import hashlib, hmac, secrets

def hash_password(pw: str) -> str:
    salt = secrets.token_bytes(16)
    key = hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=5)
    return f"scrypt${salt.hex()}${key.hex()}"

def verify_password(pw: str, stored: str) -> bool:
    try:
        alg, salt, key = stored.split("$")
        if alg != "scrypt":
            return False
        actual = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=5)
        return hmac.compare_digest(actual, bytes.fromhex(key))
    except ValueError:
        return False
```

Flask varsa `werkzeug.security.generate_password_hash` / `check_password_hash`, Django'da yerleşik olan yeter.

- Token için `secrets.token_urlsafe(32)`; `random` tahmin edilebilir.
- `subprocess.run(["ping", "-c", "1", host])`; `shell=True` ve `os.system` kullanma.
- `yaml.safe_load`; güvenilmeyen veriye `pickle`, `eval`, `joblib.load` yok.
- `tarfile.extractall(filter="data")`.
- XML: `defusedxml`; lxml'de `resolve_entities=False`.
- Yol denetimi: `p = (BASE / name).resolve(); p.is_relative_to(BASE.resolve())`.
- SSRF: `ipaddress.ip_address(a).is_global` ile çözülen her adresi denetle; `requests.get(..., allow_redirects=False, timeout=5)`.
- `assert` ile yetki denetimi yapma; `python -O` kaldırır.
