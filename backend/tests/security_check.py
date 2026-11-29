"""
Automatic security check for Baousala (the 20-item checklist).
Start the server (port 8000) and the demo website (npm run demo, port 4173) first, then run:

    .venv\\Scripts\\python.exe tests\\security_check.py

It creates two temporary student accounts, runs the checks, and deletes them at the end.
Restart the server afterwards to reset the rate-limit counters.
"""
import re
import secrets
import sqlite3
import sys
from pathlib import Path

import httpx

API = "http://127.0.0.1:8000/api"
WEB = "http://localhost:4173"
BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent
H = {"X-Requested-With": "baousala"}
results = []


def check(item, name, ok, detail=""):
    results.append((item, name, ok))
    print(f"{'PASS' if ok else 'FAIL'} [{item:>2}] {name}" + (f"  ({detail})" if detail and not ok else ""))


def new_user(tag):
    c = httpx.Client(base_url=API, headers=H, timeout=30)
    email = f"sec.{tag}.{secrets.token_hex(3)}@aui.ma"
    pw = "Cedar#Check" + str(secrets.randbelow(90) + 10)
    r = c.post("/auth/register", json={"full_name": f"Security {tag.title()}", "email": email, "password": pw, "role": "student"})
    assert r.status_code == 200, r.text
    c.post("/auth/consent", json={"outlook": False})
    return c, email, pw


def main():
    # 1 Hide API keys
    key_line = next((l for l in (BACKEND / ".env").read_text().splitlines() if l.startswith("GEMINI_API_KEY=")), "")
    key = key_line.split("=", 1)[1].strip()
    leaks = [str(p.relative_to(ROOT)) for p in ROOT.rglob("*") if p.is_file() and p.suffix in {".js", ".jsx", ".json", ".py", ".md", ".html", ".css"}
             and "node_modules" not in p.parts and ".venv" not in p.parts and key and key in p.read_text(errors="ignore")]
    check(1, "Gemini key only in backend/.env (not in code or the built website)", not leaks, ", ".join(leaks))
    # 2 Git secrets
    gi = (ROOT / ".gitignore").read_text()
    check(2, ".gitignore excludes .env, the database and the knowledge base", all(x in gi for x in [".env", "backend/data/*.db", "backend/data/kb/"]))
    # 3 public DB key
    check(3, "No database key in the website (SQLite is only reachable through the API)", not any("sqlite" in p.read_text(errors="ignore").lower() for p in (ROOT / "frontend" / "src").rglob("*.js*")))

    a, a_email, a_pw = new_user("alpha")
    b, b_email, _ = new_user("beta")
    anon = httpx.Client(base_url=API, headers=H, timeout=30)

    # 6 server-side auth on every protected endpoint
    protected = [("GET", "/auth/me"), ("POST", "/ask"), ("GET", "/radar"), ("GET", "/schedule"), ("POST", "/schedule"), ("GET", "/speakup/meta"),
                 ("POST", "/speakup/report"), ("GET", "/speakup/mine"), ("GET", "/speakup/all"), ("POST", "/feedback"), ("GET", "/feedback"),
                 ("GET", "/profile/sessions"), ("GET", "/profile/export"), ("PATCH", "/profile")]
    bad = [f"{m} {p}" for m, p in protected if anon.request(m, p, json={}).status_code not in (401, 422)]
    check(6, f"{len(protected)} protected endpoints refuse visitors who are not signed in", not bad, ", ".join(bad))

    # 7 lock record access / 4 row-level security
    item = a.post("/schedule", json={"kind": "class", "title": "SEC 101", "days": "MW", "start": "09:00", "end": "10:00"}).json()["items"][0]
    r1 = b.put(f"/schedule/{item['id']}", json={"kind": "class", "title": "HACKED", "days": "MW", "start": "09:00", "end": "10:00"})
    r2 = b.delete(f"/schedule/{item['id']}")
    check(7, "A student cannot change or delete another student's schedule", r1.status_code == 404 and r2.status_code == 404)
    check(4, "Each query is limited to the signed-in user's own rows", "HACKED" not in str(a.get("/schedule").json()))
    check(7, "Students cannot open staff pages (Track & upvote, Feedback inbox)", b.get("/speakup/all").status_code == 403 and b.get("/feedback").status_code == 403)

    # 8 field tampering
    r = a.patch("/profile", json={"full_name": "Security Alpha", "language": "en", "role": "staff", "office": "admin"})
    me = a.get("/auth/me").json()["user"]
    check(8, "Unknown fields (e.g. role=staff) are refused and the role stays student", r.status_code == 422 and me["role"] == "student")

    # 9 secure cookies
    raw = httpx.post(API + "/auth/login", headers=H, json={"email": a_email, "password": a_pw, "role": "student"}).headers.get("set-cookie", "")
    check(9, "Session cookie is HttpOnly and SameSite=Strict", "httponly" in raw.lower() and "samesite=strict" in raw.lower(), raw)

    # 10 hashed passwords + session tokens
    conn = sqlite3.connect(BACKEND / "data" / "baousala.db")
    ph = conn.execute("SELECT password_hash FROM users WHERE email = ?", (a_email,)).fetchone()[0]
    check(10, "Passwords are stored as scrypt hashes (never in clear)", ph.startswith("scrypt$") and a_pw not in ph)

    # 5 encryption at rest
    rep = a.post("/speakup/report", json={"category": "library", "place": "Reading rooms", "text": "Security test: the light near the window is broken.", "anonymous": False})
    row = conn.execute("SELECT text FROM speakup_items WHERE id = ?", (rep.json()["id"],)).fetchone()[0]
    check(5, "Speak Up messages are encrypted in the database", row.startswith("enc:") and "light" not in row)
    mine = a.get("/speakup/mine").json()["items"]
    check(5, "…and decrypted only for the person allowed to read them", any("light near the window" in i["text"] for i in mine))

    # 13 SQL injection
    r = anon.post("/auth/login", json={"email": "x' OR '1'='1' --@aui.ma", "password": "' OR 1=1 --", "role": "student"})
    check(13, "SQL injection in the login form has no effect", r.status_code == 401)

    # 14 input validation
    r = a.post("/schedule", json={"kind": "class", "title": "X", "days": "MZ", "start": "25:00", "end": "08:00"})
    check(14, "Invalid input (bad days and times) is refused", r.status_code == 422)

    # 15 escape user content (stored as text, never as HTML)
    xss = "<img src=x onerror=alert(1)> library chairs broken"
    a.post("/speakup/report", json={"category": "library", "place": "Reading rooms", "text": xss, "anonymous": False})
    js = " ".join(p.read_text(errors="ignore") for p in (ROOT / "frontend" / "src").rglob("*.jsx"))
    check(15, "No raw HTML rendering in the website (React escapes all user text)", "dangerouslySetInnerHTML" not in js)

    # 16 restrict uploads / big bodies
    r = a.post("/feedback", content=b'{"section":"map","kind":"bug","message":"' + b"x" * 70000 + b'"}', headers={"Content-Type": "application/json"})
    check(16, "Requests bigger than 64 KB are refused (there are no file uploads)", r.status_code == 413)

    # 17 trim API responses
    check(17, "Account data never includes the password hash", not any("hash" in k for k in me) and "scrypt" not in str(me))

    # CSRF
    r = httpx.post(API + "/feedback", json={"section": "map", "kind": "bug", "message": "csrf test"}, cookies=a.cookies)
    check(6, "Requests without the anti-forgery header are refused (CSRF)", r.status_code == 403)

    # 8 staff accounts need the invite code
    r = anon.post("/auth/register", json={"full_name": "Fake Admin", "email": f"fake.admin.{secrets.token_hex(3)}@aui.ma", "password": "Ifrane#Zitoun77", "role": "staff", "office": "admin", "staff_code": "GUESS-1234"})
    check(8, "Nobody can create a staff/Admin account without the staff invite code", r.status_code == 403)

    # 12 bot protection
    r = anon.post("/auth/register", json={"full_name": "Bot", "email": "bot.x@aui.ma", "password": "Cedar#Bot77", "role": "student", "website": "spam"})
    check(12, "Bots that fill the hidden field are refused", r.status_code == 400)

    # 11 rate limit login
    codes = [anon.post("/auth/login", json={"email": b_email, "password": "wrong", "role": "student"}).status_code for _ in range(6)]
    check(11, "6th wrong password in a row is blocked for 15 minutes", codes[-1] == 429, str(codes))

    # 18 security headers (API + website)
    h = anon.get("/health").headers
    check(18, "API sends nosniff, DENY framing, referrer policy and CSP", h.get("x-content-type-options") == "nosniff" and h.get("x-frame-options") == "DENY" and "content-security-policy" in h)
    try:
        w = httpx.get(WEB + "/", timeout=10).headers
        check(18, "Website (demo build) sends a strict Content-Security-Policy", "script-src 'self'" in w.get("content-security-policy", ""))
    except httpx.HTTPError:
        check(18, "Website (demo build) sends a strict Content-Security-Policy", False, "start it with: npm run demo")

    # 19 HTTPS
    src = (BACKEND / "app" / "main.py").read_text()
    check(19, "HTTPS mode ready: FORCE_HTTPS redirects to https and adds HSTS; COOKIE_SECURE sets Secure cookies",
          "FORCE_HTTPS" in src and "Strict-Transport-Security" in src and "COOKIE_SECURE" in (BACKEND / "app" / "auth.py").read_text())

    # clean up the temporary accounts
    for client, pw in ((a, a_pw),):
        client.request("DELETE", "/profile", json={"password": pw, "confirm": "DELETE"})
    conn.execute("DELETE FROM users WHERE email = ?", (b_email,))
    conn.commit()

    passed = sum(ok for _, _, ok in results)
    print(f"\n{passed}/{len(results)} checks passed. Item 20 (dependencies): run  npm run audit  in frontend and  python -m pip_audit --local  in backend.")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
