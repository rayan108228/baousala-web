"""One-time: encrypt Speak Up and feedback texts saved before encryption was added (safe to run again)."""
import sqlite3
from pathlib import Path

from dotenv import load_dotenv

BACKEND = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND / ".env")
import sys; sys.path.insert(0, str(BACKEND))  # noqa: E702
from app.crypto import PREFIX, enc  # noqa: E402

conn = sqlite3.connect(BACKEND / "data" / "baousala.db")
done = 0
for table, cols in {"speakup_items": ["text", "detail", "response"], "feedback": ["message"]}.items():
    for row in conn.execute(f"SELECT id, {', '.join(cols)} FROM {table}").fetchall():  # table/column names are fixed above
        updates = {c: enc(v) for c, v in zip(cols, row[1:]) if v and not v.startswith(PREFIX)}
        if updates:
            conn.execute(f"UPDATE {table} SET {', '.join(c + ' = ?' for c in updates)} WHERE id = ?", (*updates.values(), row[0]))
            done += 1
conn.commit()
print("rows encrypted:", done)
