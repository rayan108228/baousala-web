"""
The database: one small SQLite file (backend/data/baousala.db).

Every query uses "?" placeholders, never string formatting,
so nobody can inject SQL through a form (checklist item 13).
"""
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "baousala.db"


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    with connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                email           TEXT NOT NULL UNIQUE COLLATE NOCASE,
                full_name       TEXT NOT NULL,
                password_hash   TEXT,                 -- empty for Microsoft sign-in accounts
                provider        TEXT NOT NULL DEFAULT 'password',  -- 'password' or 'microsoft_demo'
                role            TEXT NOT NULL CHECK (role IN ('student', 'staff')),
                office          TEXT,                 -- staff only: an office key, or 'admin'
                consent_outlook INTEGER,              -- NULL = not asked yet, 0 = no, 1 = yes
                language        TEXT NOT NULL DEFAULT 'en',
                created_at      TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token_hash  TEXT PRIMARY KEY,         -- we store a hash of the cookie, never the cookie itself
                user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at  TEXT NOT NULL,
                created_at  TEXT NOT NULL DEFAULT (datetime('now'))
            );
            """
        )
        cols = {r[1] for r in conn.execute("PRAGMA table_info(sessions)")}
        if "user_agent" not in cols:  # added in Task 10 (signed-in devices list)
            conn.execute("ALTER TABLE sessions ADD COLUMN user_agent TEXT NOT NULL DEFAULT ''")
