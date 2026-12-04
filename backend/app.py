"""Flask application for the Coastal Catch fish marketplace prototype."""
from __future__ import annotations

import os
import json
import sqlite3
import uuid
from datetime import datetime
from functools import wraps
from pathlib import Path
from urllib.error import URLError, HTTPError
from urllib.request import Request, urlopen
from urllib.parse import urlencode

from flask import (Flask, abort, flash, g, jsonify, redirect, render_template,
                   request, send_from_directory, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

ROOT = Path(__file__).resolve().parent.parent
def load_local_env():
    """Load simple KEY=VALUE entries from the project .env without extra dependencies."""
    env_file = ROOT / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key.strip(), value)

load_local_env()
DB_PATH = Path(os.environ.get("DATABASE_PATH", ROOT / "instance" / "marketplace.sqlite3"))
UPLOAD_ROOT = Path(os.environ.get("UPLOAD_FOLDER", ROOT / "uploads"))
IMAGE_EXTS = {"jpg", "jpeg", "png", "webp"}
AUDIO_EXTS = {"webm", "ogg", "wav", "mp3", "m4a", "mp4"}
app = Flask(__name__, template_folder="../frontend/templates", static_folder="../frontend/static")
app.config.update(SECRET_KEY=os.environ.get("SECRET_KEY", "dev-only-change-me"), MAX_CONTENT_LENGTH=12 * 1024 * 1024,
                  SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")

SCHEMA = """
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL, phone TEXT, role TEXT NOT NULL CHECK(role IN ('fisherman','customer')),
 preferred_language TEXT NOT NULL DEFAULT 'en', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS listings(id INTEGER PRIMARY KEY, fisherman_id INTEGER NOT NULL REFERENCES users(id),
 fish_name TEXT NOT NULL, quantity REAL NOT NULL CHECK(quantity > 0), price REAL NOT NULL CHECK(price >= 0),
 image_path TEXT, catch_date TEXT, availability_date TEXT, availability_time TEXT,
 catch_period TEXT, availability_until TEXT,
 voice_only INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'available', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS listing_audio(id INTEGER PRIMARY KEY, listing_id INTEGER UNIQUE NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
 fisherman_id INTEGER NOT NULL REFERENCES users(id), audio_path TEXT NOT NULL, audio_format TEXT, audio_language TEXT,
 audio_only INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES users(id),
 fisherman_id INTEGER NOT NULL REFERENCES users(id), listing_id INTEGER NOT NULL REFERENCES listings(id),
 quantity REAL NOT NULL CHECK(quantity > 0), total_price REAL NOT NULL, order_status TEXT NOT NULL DEFAULT 'pending',
 created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL REFERENCES users(id),
 receiver_id INTEGER NOT NULL REFERENCES users(id), message_type TEXT NOT NULL, original_text TEXT,
 translated_text TEXT, original_audio_path TEXT, translated_audio_path TEXT, language TEXT,
 created_at TEXT NOT NULL, delivery_status TEXT NOT NULL DEFAULT 'sent');
CREATE TABLE IF NOT EXISTS tulu_messages(id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL REFERENCES users(id),
 receiver_id INTEGER NOT NULL REFERENCES users(id), audio_path TEXT NOT NULL, audio_format TEXT,
 duration REAL, created_at TEXT NOT NULL, delivery_status TEXT NOT NULL DEFAULT 'sent');
"""

def now():
    return datetime.now().astimezone().isoformat(timespec="seconds")

def db():
    if "db" not in g:
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db

@app.teardown_appcontext
def close_db(_error=None):
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()

def init_db():
    with app.app_context():
        db().executescript(SCHEMA)
        db().commit()
        for folder in ("fish_images", "original_audio", "translated_audio", "tulu_audio"):
            (UPLOAD_ROOT / folder).mkdir(parents=True, exist_ok=True)

@app.before_request
def ensure_db():
    if not DB_PATH.exists():
        init_db()
    else:
        # CREATE IF NOT EXISTS also applies the listing-audio table to existing demo databases.
        db().executescript(SCHEMA)
        db().commit()
    columns = {row["name"] for row in db().execute("PRAGMA table_info(listings)")}
    if "catch_period" not in columns:
        db().execute("ALTER TABLE listings ADD COLUMN catch_period TEXT")
    if "availability_until" not in columns:
        db().execute("ALTER TABLE listings ADD COLUMN availability_until TEXT")
    if "voice_only" not in columns:
        db().execute("ALTER TABLE listings ADD COLUMN voice_only INTEGER NOT NULL DEFAULT 0")
    audio_columns = {row["name"] for row in db().execute("PRAGMA table_info(listing_audio)")}
    if "audio_language" not in audio_columns:
        db().execute("ALTER TABLE listing_audio ADD COLUMN audio_language TEXT")
    if "audio_only" not in audio_columns:
        db().execute("ALTER TABLE listing_audio ADD COLUMN audio_only INTEGER NOT NULL DEFAULT 0")
    db().commit()
    g.user = db().execute("SELECT id,name,email,phone,role,preferred_language FROM users WHERE id=?", (session.get("user_id"),)).fetchone() if session.get("user_id") else None

def login_required(role=None):
    def decorate(fn):
        @wraps(fn)
        def wrapped(*args, **kwargs):
            if not g.user:
                flash("Please sign in to continue.", "error")
                return redirect(url_for("login"))
            if role and g.user["role"] != role:
                abort(403)
            return fn(*args, **kwargs)
        return wrapped
    return decorate

def save_upload(file, folder, allowed):
    if not file or not file.filename:
        return None
    original = secure_filename(file.filename)
    if "." not in original or original.rsplit(".", 1)[1].lower() not in allowed:
        raise ValueError("That file type is not supported.")
    ext = original.rsplit(".", 1)[1].lower()
    mime = (file.mimetype or "").lower()
    valid_mime = (mime in {"image/jpeg", "image/png", "image/webp"}) if folder == "fish_images" else (mime.startswith("audio/") or (ext == "mp4" and mime in {"video/mp4", "application/octet-stream"}))
    if not valid_mime:
        raise ValueError("The uploaded file content type does not match a supported image or audio format.")
    name = f"{uuid.uuid4().hex}.{ext}"
    target = UPLOAD_ROOT / folder / name
    target.parent.mkdir(parents=True, exist_ok=True)
    file.save(target)
    return f"{folder}/{name}"

@app.get("/")
def home():
    listings = db().execute("SELECT l.*,u.name fisherman_name,la.audio_path voice_note_path FROM listings l JOIN users u ON u.id=l.fisherman_id LEFT JOIN listing_audio la ON la.listing_id=l.id WHERE l.status IN ('available','voice_only') ORDER BY l.created_at DESC LIMIT 6").fetchall()
    return render_template("home.html", listings=listings)

@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        name, email, password = (request.form.get(k, "").strip() for k in ("name", "email", "password"))
        role = request.form.get("role")
        if not name or not email or len(password) < 8 or role not in ("fisherman", "customer"):
            flash("Enter your name and email, choose a role, and use a password of at least 8 characters.", "error")
        else:
            try:
                cur = db().execute("INSERT INTO users(name,email,password_hash,phone,role,preferred_language,created_at) VALUES(?,?,?,?,?,?,?)",
                    (name, email.lower(), generate_password_hash(password), request.form.get("phone", "").strip(), role, request.form.get("language", "en"), now()))
                db().commit(); session["user_id"] = cur.lastrowid
                return redirect(url_for("dashboard"))
            except sqlite3.IntegrityError:
                flash("An account with that email already exists.", "error")
    return render_template("auth.html", mode="register")

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        user = db().execute("SELECT * FROM users WHERE email=?", (request.form.get("email", "").lower().strip(),)).fetchone()
        if user and check_password_hash(user["password_hash"], request.form.get("password", "")):
            session.clear(); session["user_id"] = user["id"]
            return redirect(url_for("dashboard"))
        flash("Email or password is incorrect.", "error")
    return render_template("auth.html", mode="login")

@app.post("/logout")
def logout():
    session.clear(); return redirect(url_for("home"))

@app.get("/dashboard")
@login_required()
def dashboard():
    if g.user["role"] == "fisherman":
        listings = db().execute("SELECT l.*,la.audio_path voice_note_path FROM listings l LEFT JOIN listing_audio la ON la.listing_id=l.id WHERE l.fisherman_id=? ORDER BY l.created_at DESC", (g.user["id"],)).fetchall()
        orders = db().execute("SELECT o.*,l.fish_name,u.name customer_name FROM orders o JOIN listings l ON l.id=o.listing_id JOIN users u ON u.id=o.customer_id WHERE o.fisherman_id=? ORDER BY o.created_at DESC", (g.user["id"],)).fetchall()
    else:
        listings = db().execute("SELECT l.*,u.name fisherman_name,la.audio_path voice_note_path FROM listings l JOIN users u ON u.id=l.fisherman_id LEFT JOIN listing_audio la ON la.listing_id=l.id WHERE l.status IN ('available','voice_only') ORDER BY l.created_at DESC").fetchall()
        orders = db().execute("SELECT o.*,l.fish_name,u.name fisherman_name FROM orders o JOIN listings l ON l.id=o.listing_id JOIN users u ON u.id=o.fisherman_id WHERE o.customer_id=? ORDER BY o.created_at DESC", (g.user["id"],)).fetchall()
    return render_template("dashboard.html", listings=listings, orders=orders)

@app.get("/marketplace")
def marketplace():
    q = request.args.get("q", "").strip(); max_price = request.args.get("max_price", "").strip()
    sql = "SELECT l.*,u.name fisherman_name,la.audio_path voice_note_path FROM listings l JOIN users u ON u.id=l.fisherman_id LEFT JOIN listing_audio la ON la.listing_id=l.id WHERE (l.status='voice_only' OR (l.status='available' AND l.quantity>0))"
    args = []
    if q: sql += " AND l.fish_name LIKE ?"; args.append(f"%{q}%")
    try:
        if max_price: sql += " AND l.price<=?"; args.append(float(max_price))
    except ValueError: pass
    listings = db().execute(sql + " ORDER BY l.created_at DESC", args).fetchall()
    return render_template("marketplace.html", listings=listings)

@app.route("/listings/new", methods=["GET", "POST"])
@login_required("fisherman")
def add_listing():
    if request.method == "POST":
        try:
            fish = request.form.get("fish_name", "").strip()
            qty_raw, price_raw = request.form.get("quantity", "").strip(), request.form.get("price", "").strip()
            try: qty, price = float(qty_raw), float(price_raw)
            except ValueError: qty, price = 0, 0
            voice_language = request.form.get("audio_language", "en")
            if voice_language not in ("en", "kn", "tcy"): voice_language = "en"
            voice_only = request.form.get("voice_only") == "1" or not (fish and qty_raw and price_raw and qty > 0 and price >= 0)
            voice_file = request.files.get("listing_voice_audio")
            voice_folder = "tulu_audio" if voice_language == "tcy" else "original_audio"
            image_file = request.files.get("image")
            if voice_only and (not image_file or not image_file.filename):
                raise ValueError("Add a catch photo to publish a voice-only listing.")
            voice_path = save_upload(voice_file, voice_folder, AUDIO_EXTS)
            if voice_only and not voice_path:
                raise ValueError("Record a voice message before publishing without fish, quantity, and price details.")
            if voice_only:
                fish, qty, price = "Voice-only catch", 0.001, 0
            catch_period = request.form.get("catch_period", "").strip().lower()
            if not voice_only and catch_period not in ("", "morning", "afternoon", "evening"):
                raise ValueError("Choose morning, afternoon, or evening for the catch period.")
            image = save_upload(image_file, "fish_images", IMAGE_EXTS)
            if voice_only and not image:
                raise ValueError("Add a catch photo to publish a voice-only listing.")
            cur = db().execute(
                "INSERT INTO listings(fisherman_id,fish_name,quantity,price,image_path,catch_period,availability_until,voice_only,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
                (g.user["id"], fish, qty, price, image, None if voice_only else (catch_period or None), None if voice_only else (request.form.get("availability_until") or None), int(voice_only), "voice_only" if voice_only else "available", now()))
            if voice_path:
                db().execute("INSERT INTO listing_audio(listing_id,fisherman_id,audio_path,audio_format,audio_language,audio_only,created_at) VALUES(?,?,?,?,?,?,?)",
                    (cur.lastrowid,g.user["id"],voice_path,voice_path.rsplit(".",1)[-1],voice_language,int(voice_only or voice_language=="tcy"),now()))
            db().commit()
            flash("Voice-only listing published." if voice_only else "Your catch is now listed.", "success")
            return redirect(url_for("dashboard"))
        except (ValueError, sqlite3.Error) as exc:
            db().rollback()
            flash(str(exc) or "Could not save listing.", "error")
    return render_template("add_fish.html")

@app.post("/listings/<int:listing_id>/delete")
@login_required("fisherman")
def delete_listing(listing_id):
    db().execute("UPDATE listings SET status='removed' WHERE id=? AND fisherman_id=?", (listing_id, g.user["id"]))
    db().commit(); flash("Listing removed.", "success"); return redirect(url_for("dashboard"))

@app.route("/listings/<int:listing_id>/edit", methods=["GET", "POST"])
@login_required("fisherman")
def edit_listing(listing_id):
    listing = db().execute("SELECT * FROM listings WHERE id=? AND fisherman_id=?", (listing_id, g.user["id"])).fetchone()
    if not listing or listing["voice_only"]: abort(404)
    if request.method == "POST":
        try:
            fish = request.form.get("fish_name", "").strip()
            qty, price = float(request.form.get("quantity", "")), float(request.form.get("price", ""))
            if not fish or qty <= 0 or price < 0: raise ValueError("Enter a fish type, positive quantity, and valid price.")
            catch_period = request.form.get("catch_period", "").strip().lower()
            if catch_period not in ("", "morning", "afternoon", "evening"): raise ValueError("Choose a valid catch period.")
            image = save_upload(request.files.get("image"), "fish_images", IMAGE_EXTS) or listing["image_path"]
            db().execute("UPDATE listings SET fish_name=?,quantity=?,price=?,image_path=?,catch_period=?,availability_until=?,status=CASE WHEN status='removed' THEN status ELSE 'available' END WHERE id=? AND fisherman_id=?",
                (fish, qty, price, image, catch_period or None, request.form.get("availability_until") or None, listing_id, g.user["id"]))
            voice_language = request.form.get("audio_language", "en")
            if voice_language not in ("en", "kn", "tcy"): voice_language = "en"
            voice_file = request.files.get("listing_voice_audio")
            voice_folder = "tulu_audio" if voice_language == "tcy" else "original_audio"
            voice_path = save_upload(voice_file, voice_folder, AUDIO_EXTS)
            if voice_path:
                db().execute("INSERT INTO listing_audio(listing_id,fisherman_id,audio_path,audio_format,audio_language,audio_only,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(listing_id) DO UPDATE SET audio_path=excluded.audio_path,audio_format=excluded.audio_format,audio_language=excluded.audio_language,audio_only=excluded.audio_only,created_at=excluded.created_at",
                    (listing_id,g.user["id"],voice_path,voice_path.rsplit(".",1)[-1],voice_language,int(voice_language=="tcy"),now()))
            db().commit(); flash("Listing updated.", "success"); return redirect(url_for("dashboard"))
        except (ValueError, sqlite3.Error) as exc:
            db().rollback(); flash(str(exc) or "Could not update listing.", "error")
    return render_template("add_fish.html", listing=listing)

@app.post("/listings/<int:listing_id>/order")
@login_required("customer")
def place_order(listing_id):
    try:
        qty = float(request.form.get("quantity", ""))
        if qty <= 0: raise ValueError()
        conn = db(); conn.execute("BEGIN IMMEDIATE")
        listing = conn.execute("SELECT * FROM listings WHERE id=? AND status='available'", (listing_id,)).fetchone()
        if not listing or qty > listing["quantity"]: raise ValueError("Requested quantity is no longer available.")
        conn.execute("INSERT INTO orders(customer_id,fisherman_id,listing_id,quantity,total_price,created_at) VALUES(?,?,?,?,?,?)", (g.user["id"], listing["fisherman_id"], listing_id, qty, round(qty * listing["price"], 2), now()))
        remaining = listing["quantity"] - qty
        conn.execute("UPDATE listings SET quantity=?,status=? WHERE id=?", (remaining, "sold" if remaining <= 0 else "available", listing_id))
        conn.commit(); flash("Order placed. The fisherman can confirm it from their dashboard.", "success")
    except (ValueError, sqlite3.Error):
        db().rollback(); flash("Order could not be placed. Check the available quantity and try again.", "error")
    return redirect(url_for("dashboard"))

@app.post("/orders/<int:order_id>/status")
@login_required("fisherman")
def order_status(order_id):
    status = request.form.get("status")
    if status not in ("confirmed", "completed", "cancelled"): abort(400)
    conn = db(); order = conn.execute("SELECT * FROM orders WHERE id=? AND fisherman_id=?", (order_id, g.user["id"])).fetchone()
    if not order: abort(404)
    conn.execute("BEGIN IMMEDIATE")
    current = conn.execute("SELECT order_status FROM orders WHERE id=?", (order_id,)).fetchone()["order_status"]
    if current not in ("pending", "confirmed"):
        conn.rollback(); flash("This order is already closed.", "error"); return redirect(url_for("dashboard"))
    if status == "cancelled" and current != "cancelled":
        conn.execute("UPDATE listings SET quantity=quantity+?,status=CASE WHEN status='removed' THEN status ELSE 'available' END WHERE id=?", (order["quantity"], order["listing_id"]))
    conn.execute("UPDATE orders SET order_status=? WHERE id=?", (status, order_id)); conn.commit()
    flash(f"Order {status}.", "success"); return redirect(url_for("dashboard"))

@app.get("/messages")
@login_required()
def messages():
    people = db().execute("SELECT DISTINCT u.id,u.name,u.role FROM users u JOIN (SELECT receiver_id other FROM messages WHERE sender_id=? UNION SELECT sender_id FROM messages WHERE receiver_id=? UNION SELECT receiver_id FROM tulu_messages WHERE sender_id=? UNION SELECT sender_id FROM tulu_messages WHERE receiver_id=?) x ON x.other=u.id ORDER BY u.name", (g.user["id"],)*4).fetchall()
    selected = request.args.get("with", type=int)
    if selected and not db().execute("SELECT id FROM users WHERE id=?", (selected,)).fetchone(): abort(404)
    msgs = []
    if selected:
        msgs = db().execute("SELECT * FROM messages WHERE (sender_id=? AND receiver_id=?) OR (sender_id=? AND receiver_id=?) ORDER BY created_at", (g.user["id"], selected, selected, g.user["id"])).fetchall()
        tulu = db().execute("SELECT * FROM tulu_messages WHERE (sender_id=? AND receiver_id=?) OR (sender_id=? AND receiver_id=?) ORDER BY created_at", (g.user["id"], selected, selected, g.user["id"])).fetchall()
        msgs = sorted(list(msgs)+list(tulu), key=lambda m:m["created_at"])
    return render_template("messages.html", people=people, selected=selected, messages=msgs)

def peer_ok(peer):
    return db().execute("SELECT id FROM users WHERE id=?", (peer,)).fetchone() is not None

class TranslationUnavailable(Exception):
    pass

def translate_text(text, source, target):
    """Translate using Azure (Kannada supported) or a configured LibreTranslate instance."""
    azure_key = os.environ.get("AZURE_TRANSLATOR_KEY")
    if azure_key:
        base = os.environ.get("AZURE_TRANSLATOR_ENDPOINT", "https://api.cognitive.microsofttranslator.com").rstrip("/")
        if base.endswith("/translate"):
            endpoint = base
        elif base.endswith("/translator/text/v3.0"):
            endpoint = base + "/translate"
        elif "api.cognitive.microsofttranslator.com" in base:
            endpoint = base + "/translate"
        else:
            endpoint = base + "/translator/text/v3.0/translate"
        query = urlencode({"api-version":"3.0", "from":source, "to":target})
        headers = {"Content-Type":"application/json", "Ocp-Apim-Subscription-Key":azure_key}
        region = os.environ.get("AZURE_TRANSLATOR_REGION")
        if region: headers["Ocp-Apim-Subscription-Region"] = region
        req = Request(endpoint + "?" + query, data=json.dumps([{"Text":text}]).encode(), headers=headers)
        try:
            with urlopen(req, timeout=12) as response:
                result = json.loads(response.read())
            return result[0]["translations"][0]["text"]
        except (URLError, HTTPError, TimeoutError, ValueError, KeyError, IndexError) as exc:
            raise TranslationUnavailable("Azure Translator failed. Check the key, region, endpoint, and Kannada language support.") from exc

    libre_url = os.environ.get("LIBRETRANSLATE_URL")
    if libre_url:
        payload = json.dumps({"q":text,"source":source,"target":target,"format":"text","api_key":os.environ.get("LIBRETRANSLATE_API_KEY","")}).encode()
        req = Request(libre_url.rstrip("/") + "/translate", data=payload, headers={"Content-Type":"application/json"})
        try:
            with urlopen(req, timeout=12) as response:
                translated = json.loads(response.read()).get("translatedText")
            if translated: return translated
            raise ValueError("No translated text returned.")
        except (URLError, HTTPError, TimeoutError, ValueError) as exc:
            raise TranslationUnavailable("LibreTranslate failed or does not support this language pair. For Kannada, configure Azure Translator.") from exc

    raise TranslationUnavailable("Kannada-to-English translation is not configured. Set AZURE_TRANSLATOR_KEY (and region/endpoint if required); the built-in vocabulary only handles known phrases.")

@app.post("/api/voice/translate")
@login_required("fisherman")
def translate_voice_entry():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    source = data.get("source_language")
    if not text or len(text) > 3000 or source not in ("en", "kn"):
        return jsonify(error="Provide a short Kannada or English transcript."), 400
    if source == "en":
        return jsonify(translated_text=text, source_language=source, target_language="en")
    try:
        translated = translate_text(text, "kn", "en")
        return jsonify(translated_text=translated, source_language="kn", target_language="en")
    except TranslationUnavailable as exc:
        code = 503 if "not configured" in str(exc) else 502
        return jsonify(error=str(exc)), code

@app.post("/api/messages/text")
@login_required()
def send_text():
    data = request.get_json(silent=True) or {}; peer = data.get("receiver_id"); text = (data.get("text") or "").strip()
    if not isinstance(peer, int) or not peer_ok(peer) or not text or len(text) > 3000: return jsonify(error="Invalid recipient or message."), 400
    receiver = db().execute("SELECT preferred_language FROM users WHERE id=?", (peer,)).fetchone()
    translated, translation_error = None, None
    try:
        source = data.get("language", "en"); target = receiver["preferred_language"]
        translated = translate_text(text, source, target)
    except TranslationUnavailable as exc: translation_error = f"{exc} Message sent in original language."
    cur = db().execute("INSERT INTO messages(sender_id,receiver_id,message_type,original_text,translated_text,language,created_at) VALUES(?,?,?,?,?,?,?)", (g.user["id"], peer, "text", text, translated, data.get("language","en"), now()))
    db().commit(); return jsonify(id=cur.lastrowid, translated_text=translated, translation_error=translation_error)

@app.post("/api/messages/audio")
@login_required()
def send_audio():
    peer = request.form.get("receiver_id", type=int); file = request.files.get("audio")
    if not peer or not peer_ok(peer) or not file: return jsonify(error="Recipient and audio are required."), 400
    try: path = save_upload(file, "original_audio", AUDIO_EXTS)
    except ValueError as exc: return jsonify(error=str(exc)), 400
    cur = db().execute("INSERT INTO messages(sender_id,receiver_id,message_type,original_audio_path,language,created_at) VALUES(?,?,?,?,?,?)", (g.user["id"], peer, "audio", path, request.form.get("language", "en"), now()))
    db().commit(); return jsonify(id=cur.lastrowid, status="sent", note="Original audio stored. Speech recognition and translation are provided by the browser/configured services.")

@app.post("/api/messages/tulu")
@login_required()
def send_tulu():
    peer = request.form.get("receiver_id", type=int); file = request.files.get("audio")
    if not peer or not peer_ok(peer) or not file: return jsonify(error="Recipient and audio are required."), 400
    try: path = save_upload(file, "tulu_audio", AUDIO_EXTS)
    except ValueError as exc: return jsonify(error=str(exc)), 400
    ext = path.rsplit(".",1)[-1]
    cur = db().execute("INSERT INTO tulu_messages(sender_id,receiver_id,audio_path,audio_format,duration,created_at) VALUES(?,?,?,?,?,?)", (g.user["id"], peer, path, ext, request.form.get("duration", type=float), now()))
    db().commit(); return jsonify(id=cur.lastrowid, status="sent")

@app.get("/uploads/<path:relative>")
def authorized_upload(relative):
    # Listing photos are public; message audio is visible only to its two participants.
    listing = db().execute("SELECT id FROM listings WHERE image_path=? UNION SELECT listing_id id FROM listing_audio WHERE audio_path=?", (relative,relative)).fetchone()
    if not listing:
        if not g.user: abort(401)
        row = db().execute("SELECT sender_id,receiver_id FROM messages WHERE original_audio_path=? OR translated_audio_path=? UNION SELECT sender_id,receiver_id FROM tulu_messages WHERE audio_path=?", (relative, relative, relative)).fetchone()
        if not row or g.user["id"] not in (row["sender_id"], row["receiver_id"]): abort(404)
    folder, name = relative.split("/",1)
    return send_from_directory(UPLOAD_ROOT / folder, name)

@app.get("/api/profile")
@login_required()
def profile(): return jsonify(dict(g.user))

@app.errorhandler(413)
def too_large(_): return jsonify(error="Upload is too large. Maximum size is 12 MB."), 413

if __name__ == "__main__":
    init_db()
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5000)), debug=os.environ.get("FLASK_DEBUG") == "1")
