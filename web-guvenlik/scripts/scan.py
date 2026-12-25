#!/usr/bin/env python3
"""Giriş noktalarını ve incelenmesi gereken satırları listeler (salt okunur).

Kullanım: python scan.py <proje-dizini> [--json]

Çıktı bulgu değil aday listesidir. Gizli anahtar satırlarının içeriği basılmaz.
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

SKIP_DIRS = {
    "node_modules", ".git", ".next", "dist", "build", "out", "coverage", "venv",
    ".venv", "env", "__pycache__", "vendor", ".turbo", ".tox", "site-packages",
    ".vercel", ".nuxt", ".svelte-kit", ".pytest_cache",
}
JS = {".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".vue", ".svelte"}
PY = {".py"}
SQL = {".sql"}
TPL = {".html", ".htm", ".ejs", ".hbs", ".pug", ".jinja", ".j2", ".jinja2"}
CONF = {".json", ".yml", ".yaml", ".toml", ".ini", ".cfg"}
MAX_BYTES = 1_000_000

I = re.IGNORECASE
SQL_WORD = r"(?:SELECT\s|INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|\bWHERE\s|ORDER\s+BY|\bVALUES\s*\()"

# (kategori, uzantılar, desen)
RULES = [
    ("sql-birlestirme", JS, re.compile(r"`[^`]*" + SQL_WORD + r"[^`]*\$\{", I)),
    ("sql-birlestirme", JS | PY, re.compile(r"[\"'][^\"']*" + SQL_WORD + r".*[\"']\s*(?:\+|%\s*[\(\w]|\.format\()", I)),
    ("sql-birlestirme", PY, re.compile(r"\b[rb]?f[rb]?(\"{3}|'{3}|\"|').*" + SQL_WORD + r".*\{", I)),
    ("sql-ham-api", JS, re.compile(r"\$(?:query|execute)RawUnsafe|Prisma\.raw\(|sql\.raw\(|\.(?:where|having|orderBy|join)?[rR]aw\(|sequelize\.literal\(|\bliteral\(")),
    ("sql-ham-api", PY, re.compile(r"\.raw\(|\.extra\(|RawSQL\(|\btext\(\s*f[\"']|executescript\(")),
    ("postgrest-suzgec", JS, re.compile(r"\.(?:or|filter)\(\s*`[^`]*\$\{")),
    ("nosql", JS | PY, re.compile(r"\$where|find(?:One)?\(\s*(?:req\.(?:body|query)|request\.json)")),
    ("rls-yetki", SQL, re.compile(r"USING\s*\(\s*true\s*\)|WITH\s+CHECK\s*\(\s*true\s*\)|SECURITY\s+DEFINER|DISABLE\s+ROW\s+LEVEL|user_metadata|GRANT\s+ALL|CREATE\s+(?:OR\s+REPLACE\s+)?VIEW", I)),
    ("sql-dinamik", SQL, re.compile(r"\bEXECUTE\s+(?:'|format|[a-z_]+\s*(?:;|\|\||USING))|\bEXEC\s*\(|sp_executesql|%s", I)),
    ("xss", JS | TPL, re.compile(r"dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|v-html|<%-|\{\{\{|document\.write\(")),
    ("xss", JS, re.compile(r"\.(?:send|write|end)\(\s*`[^`]*<|`[^`]*<[a-z][^`]*\$\{(?!.*className)", I)),
    ("xss", PY | TPL, re.compile(r"\|\s*safe\b|Markup\(|mark_safe\(|autoescape\s+(?:off|false)|autoescape\s*=\s*False")),
    ("xss", PY, re.compile(r"\bf[\"'].*<[a-z][^>]*>.*\{", I)),
    ("sablon-enjeksiyonu", PY, re.compile(r"render_template_string\(|\bTemplate\(")),
    ("komut", JS, re.compile(r"child_process|\bexec(?:Sync)?\(\s*[`\"'].*(?:\$\{|\+)|shell\s*:\s*true")),
    ("komut", PY, re.compile(r"os\.system\(|os\.popen\(|shell\s*=\s*True")),
    ("kod-calistirma", JS | PY, re.compile(r"(?<![\w.])eval\(|new Function\(|pickle\.loads?\(|yaml\.load\(|joblib\.load\(|(?<![\w.])exec\(\s*(?:request|data|code)")),
    ("dosya-yolu", JS, re.compile(r"(?:sendFile|readFile(?:Sync)?|createReadStream|writeFile(?:Sync)?|unlink(?:Sync)?|path\.(?:join|resolve))\(.*(?:req\.|params|query|body|name)", I)),
    ("dosya-yolu", PY, re.compile(r"send_file\(|os\.path\.join\(.*(?:request|name|path)|\bopen\(.*(?:request|name|path)|extractall\(", I)),
    ("ssrf", JS, re.compile(r"(?:fetch|axios(?:\.\w+)?|got|http\.get|https\.get)\(\s*(?![\"'`]https?://[^$]*[\"'`])[\w.`]*(?:url|uri|href|link|target|req\.)", I)),
    ("ssrf", PY, re.compile(r"(?:requests|httpx|session|client)\.(?:get|post|head|request)\(\s*(?![\"'])|urlopen\(")),
    ("yonlendirme", JS | PY, re.compile(r"redirect\(\s*(?:req\.|request\.|next|url|to\b|return)", I)),
    ("toplu-atama", JS, re.compile(r"(?:data|values)\s*:\s*(?:req\.body|body)\b|\.\.\.(?:req\.)?body\b|Object\.assign\(.*body|Object\.(?:keys|entries)\(\s*(?:req\.)?body")),
    ("toplu-atama", PY, re.compile(r"\*\*(?:request|data|payload|body)|fields\s*=\s*[\"']__all__|setattr\(")),
    ("zayif-kripto", JS, re.compile(r"createHash\(\s*[\"'](?:md5|sha1|sha256|sha512)|Math\.random\(|jwt\.decode\(|algorithms?\s*:.*none", I)),
    ("zayif-kripto", PY, re.compile(r"hashlib\.(?:md5|sha1|sha256|sha512)\(|\brandom\.(?:random|randint|choice|choices)\(|verify_signature|verify\s*=\s*False")),
    ("acik-vt-portu", CONF, re.compile(r"^\s*-\s*[\"']?(?:0\.0\.0\.0:)?\d+:(?:5432|3306|1433|27017|6379|9200)\b")),
    ("ci-riski", CONF, re.compile(r"pull_request_target|permissions\s*:\s*write-all|run\s*:.*\$\{\{\s*github\.(?:event|head_ref)")),
    ("jwt-saml-oauth", JS | PY, re.compile(r"jwt\.(?:verify|decode)\(|\w+\[[^\]]*\balg\]|\bheader\.alg\b|jwtVerify\(|passport-saml|node-saml|samlify|python3?-saml|onelogin\.saml|email_verified|account_?linking|allowDangerousEmailAccountLinking", I)),
    ("zamanlama", JS | PY, re.compile(r"\b\w*(?:signature|hmac|digest|api_?key|csrf|token|secret|imza)\b[\"']?\]?\s*(?:===?|!==?)\s*(?!null|undefined|None|[\"'`]{2}|true|false|\d)[\w.]+", I)),
    ("eski-sifreleme", JS | PY, re.compile(r"aes-\d+-(?:cbc|ecb)|MODE_(?:CBC|ECB)|modes\.(?:CBC|ECB)|createCipher\(", I)),
    ("ip-basligi", JS | PY, re.compile(r"x-forwarded-(?:for|host)|x-real-ip|x-original-url|headers\.host\b|req\.hostname|request\.host\b|HTTP_X_FORWARDED|ProxyFix\(|trust proxy", I)),
    ("http-ayristirici", JS | CONF, re.compile(r"insecureHTTPParser|insecure-http-parser|http2\.create")),
    ("websocket", JS | PY, re.compile(r"new\s+(?:WebSocketServer|WebSocket\.Server|Server)\(|\.on\(\s*[\"']upgrade[\"']|@\w+\.websocket\(|socketio", I)),
    ("graphql", JS | PY, re.compile(r"buildSchema\(|new\s+GraphQLSchema\(|new\s+ApolloServer\(|graphqlHTTP\(|createYoga\(|createHandler\(\s*\{\s*schema|GraphQLRouter\(|GraphQLView")),
    ("xml", JS | PY, re.compile(r"noent\s*:\s*true|parseXml(?:String)?\(|libxmljs|lxml|resolve_entities\s*=\s*True|load_dtd\s*=\s*True|xml\.(?:etree|dom|sax)")),
    ("sablon-enjeksiyonu", JS, re.compile(r"(?:ejs|nunjucks|pug|mustache|eta)\.(?:render(?:String)?|compile)\(|Handlebars\.compile\(|\.render\([^)]*,\s*req\.(?:query|body)", I)),
    ("prototip", JS, re.compile(r"__proto__|function\s+(?:deep)?(?:merge|extend|assign)\w*\(|(?:lodash|_)\.(?:merge|mergeWith|defaultsDeep|set)\(|deep_?merge|deepExtend", I)),
    ("redos", JS | PY, re.compile(r"new RegExp\(\s*(?![\"'`/])|re\.(?:compile|match|search|fullmatch)\(\s*(?:request|data|pattern|q\b)|\([^()]*[+*](?:[^()+*|]?\?)?\)[+*]")),
    ("bcrypt-uzunluk", JS | PY, re.compile(r"bcrypt\.\w*(?:hash|compare|checkpw)\w*\(\s*(?:`|[\w.]+\s*\+)", I)),
    ("parola-duz-metin", JS | PY, re.compile(r"(?:WHERE|AND)\s+[\w.]*passw(?:or)?d\s*=|\b(?:user|row|account|kullanici)\w*(?:\.|\[[\"'])(?:password|passwd|parola|sifre)(?:[\"']\])?\s*(?:===?|!==?)\s*\w|(?:===?|!==?)\s*(?:user|row|account|kullanici)\w*(?:\.|\[[\"'])(?:password|passwd|parola|sifre)\b", I)),
    ("gizli-veri-gunluk", JS | PY, re.compile(r"(?:console\.\w+|\blog(?:ger|ging)?\.\w+|\bprint)\(.*(?:passw(?:or)?d|parola|sifre|token|secret|authorization|req\.body|request\.(?:json|form|data))", I)),
    ("tarayici-depolama", JS, re.compile(r"(?:local|session)Storage\.setItem\(.*(?:passw|parola|sifre|token|jwt|secret)", I)),
    ("kart-verisi", JS | PY | SQL, re.compile(r"\b(?:cvv2?|cvc2?|card_?number|kart_?no|kart_?numarasi)\b", I)),
    ("parola-sutunu", SQL, re.compile(r"^\s*[\"`]?(?:password|passwd|parola|sifre)[\"`]?\s+(?:text|n?varchar|n?char)", I)),
    ("yapilandirma", JS | PY, re.compile(r"debug\s*=\s*True|rejectUnauthorized\s*:\s*false|origin\s*:\s*(?:true|[\"']\*)|allow_origins\s*=\s*\[\s*[\"']\*|csrf_exempt|httpOnly\s*:\s*false|ALLOWED_HOSTS\s*=\s*\[\s*[\"']\*|err(?:or)?\.stack|traceback\.format_exc", I)),
]

SECRET = [
    re.compile(r"(?:secret|passw(?:or)?d|api_?key|token|private_?key|service_role)\w*[\"']?\s*[:=]\s*[\"'][^\"'\s$]{8,}[\"']", I),
    re.compile(r"(?:SECRET|KEY|PASSWORD|TOKEN)\w*\s*(?:\|\||\?\?)\s*[\"'][^\"']+[\"']"),
    re.compile(r"(?:environ\.get|getenv)\(\s*[\"']\w*(?:SECRET|KEY|PASSWORD|TOKEN)\w*[\"']\s*,\s*[\"'][^\"']+[\"']"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAKIA[0-9A-Z]{16}\b|\bsk_live_\w+|\bghp_\w{30,}|\bsb_secret_\w+|postgres(?:ql)?://[^:\s]+:[^@\s$]+@"),
    re.compile(r"NEXT_PUBLIC_\w*(?:SERVICE_ROLE|SECRET|PRIVATE)", I),
]

ROUTES = [
    (JS, re.compile(r"\b(?:app|router|server|fastify|api|\w+Router)\.(get|post|put|patch|delete|all)\(\s*([\"'`][^\"'`]*[\"'`])", I)),
    (PY, re.compile(r"@\w+\.(route|get|post|put|patch|delete)\(\s*([\"'][^\"']*[\"'])")),
    (PY, re.compile(r"\b(path|re_path)\(\s*(r?[\"'][^\"']*[\"'])")),
    (JS, re.compile(r"export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b()")),
    (SQL, re.compile(r"CREATE\s+(?:OR\s+REPLACE\s+)?(FUNCTION|PROCEDURE)\s+([\w.\"]+)", I)),
]
USE_SERVER = re.compile(r"^\s*[\"']use server[\"']", re.M)
ACTION = re.compile(r"\bexport\s+(?:default\s+)?(?:async\s+function|const)\s+(\w+)")
TABLE = re.compile(r"CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([\w.\"]+)", I)
RLS_ON = re.compile(r"ALTER\s+TABLE\s+(?:ONLY\s+)?([\w.\"]+)\s+ENABLE\s+ROW\s+LEVEL", I)


def files(root):
    for base, dirs, names in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for name in sorted(names):
            p = Path(base) / name
            ext = p.suffix.lower()
            is_env = name.startswith(".env")
            if ext not in JS | PY | SQL | TPL | CONF and not is_env:
                continue
            if name in {"package-lock.json", "tsconfig.json"} or ".min." in name:
                continue
            yield p, ext, is_env


def norm(name):
    return name.replace('"', "").lower().removeprefix("public.")


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("root")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    if not root.is_dir():
        ap.error(f"dizin bulunamadı: {root}")

    routes, hits, skipped = [], [], []
    tables, rls = {}, set()
    count = 0
    for p, ext, is_env in files(root):
        rel = p.relative_to(root).as_posix()
        try:
            if p.stat().st_size > MAX_BYTES:
                skipped.append(rel)
                continue
            text = p.read_text(encoding="utf-8", errors="replace")
        except OSError:
            skipped.append(rel)
            continue
        count += 1
        if ext in SQL:
            for m in TABLE.finditer(text):
                tables.setdefault(norm(m[1]), f"{rel}:{text.count(chr(10), 0, m.start()) + 1}")
            rls.update(norm(m[1]) for m in RLS_ON.finditer(text))
        has_actions = ext in JS and USE_SERVER.search(text)
        for n, line in enumerate(text.splitlines(), 1):
            loc = f"{rel}:{n}"
            if is_env:
                if re.match(r"\s*NEXT_PUBLIC_\w*(?:SERVICE|SECRET|PRIVATE)", line):
                    hits.append(("gizli-anahtar", loc, "[değer gizlendi]"))
                continue
            if has_actions and (m := ACTION.search(line)):
                routes.append((loc, "SERVER ACTION", m[1]))
            for exts, rx in ROUTES:
                if ext in exts and (m := rx.search(line)):
                    routes.append((loc, m[1].upper(), m[2].lstrip("r").strip("\"'`")))
            if ext not in SQL and any(rx.search(line) for rx in SECRET):
                hits.append(("gizli-anahtar", loc, "[değer gizlendi]"))
                continue
            seen = set()
            for cat, exts, rx in RULES:
                if ext in exts and cat not in seen and rx.search(line):
                    seen.add(cat)
                    hits.append((cat, loc, line.strip()[:140]))
        if is_env:
            hits.append(("env-dosyasi", rel, "git'te izleniyor mu ve hangi veritabanını gösteriyor, bak"))

    # RLS yalnızca Supabase/Postgres RLS kullanan projede anlamlıdır.
    if rls or (root / "supabase").is_dir():
        for t, loc in tables.items():
            if t not in rls:
                hits.append(("rls-yok", loc, f"{t}: ENABLE ROW LEVEL SECURITY bulunamadı"))

    for base, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for name in names:
            rel = (Path(base) / name).relative_to(root).as_posix()
            if re.search(r"\.(?:dump|bak|db|sqlite3?|pem|p12|pfx|key)$|(?:dump|backup|yedek).*\.(?:sql|zip|gz|csv)$", rel, I):
                hits.append(("hassas-dosya", rel, "git'te ya da web kökünde mi, gerçek veri içeriyor mu, bak"))

    hits.sort(key=lambda h: h[0])
    if args.json:
        print(json.dumps({"files": count, "routes": routes, "candidates": hits, "skipped": skipped}, ensure_ascii=False, indent=2))
        return
    print(f"{count} dosya tarandı: {root}\n\nGİRİŞ NOKTALARI ({len(routes)}): her birinde kimlik, sahiplik ve girdi denetimine bak")
    for loc, method, path in routes:
        print(f"  {loc}  {method} {path}")
    print(f"\nADAYLAR ({len(hits)}): bulgu değildir, girdiden etkiye yolu izle")
    last = None
    for cat, loc, text in hits:
        if cat != last:
            print(f" [{cat}]")
            last = cat
        print(f"  {loc}  {text}")
    if skipped:
        print("\nATLANAN: " + ", ".join(skipped))


if __name__ == "__main__":
    main()
