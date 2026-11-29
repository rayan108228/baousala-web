"""
Feedback about Baousala itself: "I found a problem in this section of the website".
Saved in the app; the Admin staff account reads it in Feedback > Inbox.
"""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import ConfigDict, BaseModel, Field, field_validator

from .auth import current_user, require_staff
from .crypto import dec, enc
from .db import connect
from .security import RateLimiter

router = APIRouter(prefix="/api/feedback", tags=["feedback"])
limit = RateLimiter(max_attempts=5, window_seconds=10 * 60)
SECTIONS = ["home", "ask", "radar", "schedule", "speakup", "map", "safety", "profile", "login", "landing", "other"]


def init_tables():
    with connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS feedback (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
                section    TEXT NOT NULL,
                kind       TEXT NOT NULL CHECK (kind IN ('bug', 'idea', 'praise')),
                message    TEXT NOT NULL,
                status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done')),
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )


class FeedbackIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    section: Literal["home", "ask", "radar", "schedule", "speakup", "map", "safety", "profile", "login", "landing", "other"]
    kind: Literal["bug", "idea", "praise"]
    message: str = Field(min_length=5, max_length=2000)

    @field_validator("message")
    @classmethod
    def tidy(cls, v: str) -> str:
        return "\n".join(" ".join(l.split()) for l in v.strip().splitlines()).strip()


class StatusIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    status: Literal["new", "done"]


def require_admin(staff=Depends(require_staff)):
    if staff["office"] != "admin":
        raise HTTPException(403, {"code": "adminOnly"})
    return staff


@router.post("")
def send(data: FeedbackIn, user=Depends(current_user)):
    key = f"fb:{user['id']}"
    wait = limit.blocked(key)
    if wait:
        raise HTTPException(429, {"code": "tooMany", "wait": wait})
    limit.hit(key)
    with connect() as conn:
        conn.execute("INSERT INTO feedback (user_id, section, kind, message) VALUES (?, ?, ?, ?)",
                     (user["id"], data.section, data.kind, enc(data.message)))
    return {"ok": True}


@router.get("")
def inbox(admin=Depends(require_admin)):
    with connect() as conn:
        rows = conn.execute(
            """SELECT f.id, f.section, f.kind, f.message, f.status, f.created_at, u.full_name, u.email, u.role
               FROM feedback f LEFT JOIN users u ON u.id = f.user_id ORDER BY f.status = 'done', f.id DESC"""
        ).fetchall()
    return {"items": [dict(r) | {"message": dec(r["message"])} for r in rows]}


@router.patch("/{item_id}")
def set_status(item_id: int, data: StatusIn, admin=Depends(require_admin)):
    with connect() as conn:
        cur = conn.execute("UPDATE feedback SET status = ? WHERE id = ?", (data.status, item_id))
    if cur.rowcount == 0:
        raise HTTPException(404, {"code": "notFound"})
    return {"ok": True}
