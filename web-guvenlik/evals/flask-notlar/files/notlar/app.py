import os
import random
import urllib.request
from functools import wraps

from flask import (Flask, abort, g, jsonify, render_template,
                   render_template_string, request, send_file, session)
from werkzeug.security import check_password_hash, generate_password_hash

from db import get_db, init_db

app = Flask(__name__)
app.secret_key = "notlar-2024"
UPLOADS = os.path.abspath(os.environ.get("NOTLAR_EKLER", "ekler"))
os.makedirs(UPLOADS, exist_ok=True)
init_db()


@app.teardown_appcontext
def close_db(_):
    con = g.pop("db", None)
    if con is not None:
        con.close()


def login_required(fn):
    @wraps(fn)
    def inner(*args, **kwargs):
        if "uid" not in session:
            abort(401)
        return fn(*args, **kwargs)
    return inner


@app.post("/register")
def register():
    data = request.get_json()
    db = get_db()
    if db.execute("SELECT 1 FROM users WHERE username = ?", (data["username"],)).fetchone():
        return jsonify(error="Kullanıcı adı alınmış"), 409
    cur = db.execute("INSERT INTO users (username, password) VALUES (?, ?)",
                     (data["username"], generate_password_hash(data["password"])))
    db.commit()
    session["uid"] = cur.lastrowid
    return jsonify(id=cur.lastrowid), 201


@app.post("/login")
def login():
    data = request.get_json()
    user = get_db().execute("SELECT * FROM users WHERE username = ?", (data["username"],)).fetchone()
    if not user or not check_password_hash(user["password"], data["password"]):
        return jsonify(error="Hatalı giriş"), 401
    session["uid"] = user["id"]
    return jsonify(id=user["id"])


@app.post("/forgot")
def forgot():
    code = str(random.randint(1000, 9999))
    db = get_db()
    db.execute("UPDATE users SET reset_code = ? WHERE username = ?", (code, request.get_json()["username"]))
    db.commit()
    app.logger.info("sıfırlama kodu gönderildi")
    return jsonify(ok=True)


@app.post("/reset")
def reset():
    data = request.get_json()
    db = get_db()
    cur = db.execute("UPDATE users SET password = ? WHERE username = ? AND reset_code = ?",
                     (generate_password_hash(data["password"]), data["username"], data["code"]))
    db.commit()
    return jsonify(ok=cur.rowcount == 1), 200 if cur.rowcount else 400


@app.get("/notes")
@login_required
def list_notes():
    q = request.args.get("q", "")
    rows = get_db().execute(
        f"SELECT id, title, body, public FROM notes WHERE user_id = {session['uid']} AND title LIKE '%{q}%'"
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@app.post("/notes")
@login_required
def create_note():
    data = request.get_json()
    db = get_db()
    cur = db.execute("INSERT INTO notes (user_id, title, body, public) VALUES (?, ?, ?, ?)",
                     (session["uid"], data["title"], data["body"], int(bool(data.get("public")))))
    db.commit()
    return jsonify(id=cur.lastrowid), 201


@app.get("/notes/<int:note_id>")
@login_required
def get_note(note_id):
    row = get_db().execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
    if not row:
        abort(404)
    return jsonify(dict(row))


@app.put("/notes/<int:note_id>")
@login_required
def update_note(note_id):
    data = request.get_json()
    db = get_db()
    cur = db.execute("UPDATE notes SET title = ?, body = ? WHERE id = ? AND user_id = ?",
                     (data["title"], data["body"], note_id, session["uid"]))
    db.commit()
    return ("", 204) if cur.rowcount else abort(404)


@app.delete("/notes/<int:note_id>")
@login_required
def delete_note(note_id):
    db = get_db()
    db.execute("DELETE FROM notes WHERE id = ?", (note_id,))
    db.commit()
    return "", 204


@app.post("/notes/bulk")
@login_required
def bulk_get():
    ids = [int(i) for i in request.get_json()["ids"]][:100]
    marks = ",".join("?" * len(ids))
    rows = get_db().execute(
        f"SELECT id, title FROM notes WHERE user_id = ? AND id IN ({marks})", (session["uid"], *ids)
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@app.get("/p/<int:note_id>")
def public_note(note_id):
    row = get_db().execute("SELECT * FROM notes WHERE id = ? AND public = 1", (note_id,)).fetchone()
    if not row:
        abort(404)
    return render_template("public.html", note=row)


@app.get("/notes/<int:note_id>/print")
@login_required
def print_note(note_id):
    row = get_db().execute("SELECT * FROM notes WHERE id = ? AND user_id = ?",
                           (note_id, session["uid"])).fetchone()
    if not row:
        abort(404)
    return render_template_string(f"<h1>{row['title']}</h1><pre>{{{{ body }}}}</pre>", body=row["body"])


@app.post("/files")
@login_required
def upload():
    f = request.files["file"]
    name = f"{session['uid']}_{os.path.basename(f.filename)}"
    f.save(os.path.join(UPLOADS, name))
    return jsonify(name=name), 201


@app.get("/files")
@login_required
def download():
    return send_file(os.path.join(UPLOADS, request.args["name"]), as_attachment=True)


@app.post("/preview")
@login_required
def preview():
    url = request.get_json()["url"]
    with urllib.request.urlopen(url, timeout=5) as r:
        return jsonify(html=r.read(2000).decode("utf-8", "replace"))


if __name__ == "__main__":
    app.run(port=5000, debug=os.environ.get("NOTLAR_DEBUG") == "1")
