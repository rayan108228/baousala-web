"""
Speak Up: report a problem / suggest an idea (students), Track & upvote / Office view (staff only).

Privacy promises (checked here, on the server):
 - Anonymous submissions are saved WITHOUT any user id. Nobody (not staff, not us) can know who sent them.
   The sender gets a random tracking code to follow the status; we only store a hash of that code.
 - Every text goes through the bad-word filter. If it is offensive, it is not saved at all and reaches no one.
 - Students never see other people's submissions. Track & upvote and Office view are staff only.
"""
import hashlib
import secrets
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import ConfigDict, BaseModel, Field, field_validator

from .auth import current_user, require_staff
from .crypto import dec, enc
from .db import connect
from .moderation import is_clean
from .offices import OFFICE_KEYS, OFFICES
from .security import RateLimiter

router = APIRouter(prefix="/api/speakup", tags=["speakup"])
submit_limit = RateLimiter(max_attempts=6, window_seconds=10 * 60)  # 6 submissions per 10 minutes per person

# "Where is the problem?" Facilities from the AUI Catalog 2025-2026 and Student Handbook 2026-2027.
# Each place has the office that receives the report.
PLACES = {
    "dining": {
        "office": "dining",
        "places": ["La Cantine Gourmet (Building 3)", "American G&B (Building 3)", "El Piccolo (Building 3)",
                   "L'Instant café (Building 2)", "Clubhouse (Building 14)", "Campus Store"],
    },
    "library": {
        "office": "library",
        "places": ["Reading rooms", "Active Learning Spaces (group rooms)", "Silent study areas", "Graduate study area",
                   "Computers, printing & scanning", "Circulation Desk", "Other area of the library"],
    },
    "office": {"office": None, "places": [o["key"] for o in OFFICES]},  # the office itself receives it
    "classroom": {
        "office": "maintenance",
        "places": [f"Building {n}" for n in ["1", "2", "3", "4", "5", "6", "7", "8", "8B", "9", "10", "11", "16 (NAB)"]] + ["Auditorium 4 (Building 4)", "Computer lab"],
    },
    "residence": {
        "office": "housing",
        "places": ["On-campus residence hall", "Building 38 (front desk)", "Downtown residence", "Laundry", "Common room / kitchen"],
    },
    "sports": {
        "office": "sports",
        "places": ["Gymnasium", "Olympic swimming pool", "Fitness center", "Main soccer field", "Second soccer field",
                   "Tennis & padel courts", "Jogging track", "Spa", "Martial arts room"],
    },
    "public": {
        "office": "maintenance",
        "places": ["Health Center (Building 26)", "Mosque", "Student Center", "Event Room (Building 2)", "Main gate",
                   "Parking", "Paths, stairs & lighting", "Green spaces", "Toilets", "Post office", "Shuttle stop"],
    },
    "other": {"office": None, "places": []},
}
IDEA_KINDS = ["event", "trip", "correction", "improvement", "policy", "other"]
STATUSES = ["received", "in_progress", "resolved", "closed"]


def init_tables():
    with connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS speakup_items (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                type          TEXT NOT NULL CHECK (type IN ('report', 'idea')),
                category      TEXT NOT NULL,
                place         TEXT NOT NULL DEFAULT '',
                detail        TEXT NOT NULL DEFAULT '',
                office        TEXT,                    -- office that must handle it (NULL = admin decides)
                text          TEXT NOT NULL,
                anonymous     INTEGER NOT NULL,
                user_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,  -- ALWAYS NULL when anonymous
                code_hash     TEXT,                    -- hash of the anonymous tracking code
                status        TEXT NOT NULL DEFAULT 'received',
                response      TEXT NOT NULL DEFAULT '',
                created_at    TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS speakup_votes (
                item_id  INTEGER NOT NULL REFERENCES speakup_items(id) ON DELETE CASCADE,
                user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                PRIMARY KEY (item_id, user_id)
            );
            """
        )


def code_hash(code: str) -> str:
    return hashlib.sha256(code.strip().upper().encode()).hexdigest()


def clean_text(v: str) -> str:
    return "\n".join(" ".join(line.split()) for line in v.strip().splitlines()).strip()


# ------------------------------------------------------------------ inputs
class ReportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    category: Literal["dining", "library", "office", "classroom", "residence", "sports", "public", "other"]
    place: str = Field(default="", max_length=80)
    detail: str = Field(default="", max_length=80)
    text: str = Field(min_length=10, max_length=2000)
    anonymous: bool = False

    @field_validator("place", "detail", "text")
    @classmethod
    def tidy(cls, v: str) -> str:
        return clean_text(v)


class IdeaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    kind: Literal["event", "trip", "correction", "improvement", "policy", "other"]
    kind_other: str = Field(default="", max_length=60)
    office: Optional[str] = Field(default=None, max_length=40)
    text: str = Field(min_length=10, max_length=2000)
    anonymous: bool = False

    @field_validator("kind_other", "text")
    @classmethod
    def tidy(cls, v: str) -> str:
        return clean_text(v)


class LookupIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    codes: list[str] = Field(max_length=30)


class RouteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    office: Optional[str] = Field(default=None, max_length=40)


class StatusIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    status: Literal["received", "in_progress", "resolved", "closed"]
    response: str = Field(default="", max_length=1500)

    @field_validator("response")
    @classmethod
    def tidy(cls, v: str) -> str:
        return clean_text(v)


# ------------------------------------------------------------------ helpers
def check_submit(user, texts: list[str]):
    key = f"user:{user['id']}"  # kept in memory only, never written to the database
    wait = submit_limit.blocked(key)
    if wait:
        raise HTTPException(429, {"code": "tooMany", "wait": wait})
    submit_limit.hit(key)
    if not all(is_clean(t) for t in texts if t):
        # Offensive: nothing is stored, nobody is notified, the text is simply dropped.
        raise HTTPException(422, {"code": "blocked"})


def save(user, *, type_, category, place, detail, office, text, anonymous) -> dict:
    code = None
    with connect() as conn:
        if anonymous:
            code = "BS-" + secrets.token_hex(4).upper()
            cur = conn.execute(
                "INSERT INTO speakup_items (type, category, place, detail, office, text, anonymous, user_id, code_hash) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, ?)",
                (type_, category, place, enc(detail), office, enc(text), code_hash(code)),
            )
        else:
            cur = conn.execute(
                "INSERT INTO speakup_items (type, category, place, detail, office, text, anonymous, user_id) VALUES (?, ?, ?, ?, ?, ?, 0, ?)",
                (type_, category, place, enc(detail), office, enc(text), user["id"]),
            )
    return {"id": cur.lastrowid, "office": office, "tracking_code": code}


def student_view(r) -> dict:
    """What the sender may see about their own submission (no other people, no votes)."""
    return {"id": r["id"], "type": r["type"], "category": r["category"], "place": r["place"], "detail": dec(r["detail"]),
            "office": r["office"], "text": dec(r["text"]), "anonymous": bool(r["anonymous"]), "status": r["status"],
            "response": dec(r["response"]), "created_at": r["created_at"], "updated_at": r["updated_at"]}


def staff_view(r, votes: int, voted: bool) -> dict:
    d = student_view(r)
    d.update({"votes": votes, "voted": voted,
              "sender": None if r["anonymous"] else {"name": r["full_name"], "email": r["email"]}})
    return d


STAFF_SELECT = """
    SELECT i.*, u.full_name, u.email,
           (SELECT COUNT(*) FROM speakup_votes v WHERE v.item_id = i.id) AS votes,
           EXISTS(SELECT 1 FROM speakup_votes v WHERE v.item_id = i.id AND v.user_id = ?) AS voted
    FROM speakup_items i LEFT JOIN users u ON u.id = i.user_id
"""


# ------------------------------------------------------------------ student routes
@router.get("/meta")
def meta(user=Depends(current_user)):
    return {"places": {k: v["places"] for k, v in PLACES.items()}, "idea_kinds": IDEA_KINDS, "statuses": STATUSES,
            "offices": [{"key": o["key"], "name": o["name"]} for o in OFFICES]}


@router.post("/report")
def report(data: ReportIn, user=Depends(current_user)):
    check_submit(user, [data.place, data.detail, data.text])
    allowed = PLACES[data.category]["places"]
    if data.category != "other" and data.place not in allowed:
        raise HTTPException(422, {"code": "invalid", "fields": ["place"]})
    office = data.place if data.category == "office" else PLACES[data.category]["office"]
    return save(user, type_="report", category=data.category, place=data.place, detail=data.detail,
                office=office, text=data.text, anonymous=data.anonymous)


@router.post("/idea")
def idea(data: IdeaIn, user=Depends(current_user)):
    check_submit(user, [data.kind_other, data.text])
    if data.office is not None and data.office not in OFFICE_KEYS:
        raise HTTPException(422, {"code": "invalid", "fields": ["office"]})
    return save(user, type_="idea", category=data.kind, place=data.kind_other if data.kind == "other" else "",
                detail="", office=data.office, text=data.text, anonymous=data.anonymous)


@router.get("/mine")
def mine(user=Depends(current_user)):
    with connect() as conn:
        rows = conn.execute("SELECT * FROM speakup_items WHERE user_id = ? ORDER BY id DESC", (user["id"],)).fetchall()
    return {"items": [student_view(r) for r in rows]}


@router.post("/lookup")
def lookup(data: LookupIn, user=Depends(current_user)):
    """Anonymous senders follow their submissions with the tracking codes kept in their own browser."""
    hashes = [code_hash(c) for c in data.codes if c]
    if not hashes:
        return {"items": []}
    with connect() as conn:
        rows = conn.execute(
            f"SELECT * FROM speakup_items WHERE code_hash IN ({','.join('?' * len(hashes))}) ORDER BY id DESC", hashes
        ).fetchall()
    return {"items": [student_view(r) for r in rows]}


# ------------------------------------------------------------------ staff routes
@router.get("/all")
def all_items(staff=Depends(require_staff)):
    with connect() as conn:
        rows = conn.execute(STAFF_SELECT + " ORDER BY i.id DESC", (staff["id"],)).fetchall()
    items = [staff_view(r, r["votes"], bool(r["voted"])) for r in rows]
    stats = {"total": len(items), "by_status": {}, "by_office": {}, "by_category": {}}
    for it in items:
        stats["by_status"][it["status"]] = stats["by_status"].get(it["status"], 0) + 1
        stats["by_office"][it["office"] or "unassigned"] = stats["by_office"].get(it["office"] or "unassigned", 0) + 1
        stats["by_category"][f"{it['type']}:{it['category']}"] = stats["by_category"].get(f"{it['type']}:{it['category']}", 0) + 1
    return {"items": items, "stats": stats}


@router.post("/{item_id}/vote")
def vote(item_id: int, staff=Depends(require_staff)):
    with connect() as conn:
        if not conn.execute("SELECT 1 FROM speakup_items WHERE id = ?", (item_id,)).fetchone():
            raise HTTPException(404, {"code": "notFound"})
        cur = conn.execute("DELETE FROM speakup_votes WHERE item_id = ? AND user_id = ?", (item_id, staff["id"]))
        if cur.rowcount == 0:
            conn.execute("INSERT INTO speakup_votes (item_id, user_id) VALUES (?, ?)", (item_id, staff["id"]))
        votes = conn.execute("SELECT COUNT(*) FROM speakup_votes WHERE item_id = ?", (item_id,)).fetchone()[0]
    return {"votes": votes, "voted": cur.rowcount == 0}


@router.patch("/{item_id}/route")
def route(item_id: int, data: RouteIn, staff=Depends(require_staff)):
    """Send an item to the office responsible for it."""
    if data.office is not None and data.office not in OFFICE_KEYS:
        raise HTTPException(422, {"code": "invalid", "fields": ["office"]})
    with connect() as conn:
        cur = conn.execute("UPDATE speakup_items SET office = ?, updated_at = datetime('now') WHERE id = ?", (data.office, item_id))
    if cur.rowcount == 0:
        raise HTTPException(404, {"code": "notFound"})
    return {"ok": True}


@router.get("/office")
def office_items(office: Optional[str] = None, staff=Depends(require_staff)):
    """Office staff see only their office. The admin can pick any office, or see everything."""
    if office is not None and office not in OFFICE_KEYS:
        raise HTTPException(422, {"code": "invalid", "fields": ["office"]})
    target = office if staff["office"] == "admin" else staff["office"]
    with connect() as conn:
        if staff["office"] == "admin" and not target:
            rows = conn.execute(STAFF_SELECT + " ORDER BY i.id DESC", (staff["id"],)).fetchall()
        else:
            rows = conn.execute(STAFF_SELECT + " WHERE i.office = ? ORDER BY i.id DESC", (staff["id"], target)).fetchall()
    return {"office": target, "is_admin": staff["office"] == "admin",
            "items": [staff_view(r, r["votes"], bool(r["voted"])) for r in rows]}


@router.patch("/{item_id}/status")
def set_status(item_id: int, data: StatusIn, staff=Depends(require_staff)):
    if data.response and not is_clean(data.response):
        raise HTTPException(422, {"code": "blocked"})
    with connect() as conn:
        row = conn.execute("SELECT office FROM speakup_items WHERE id = ?", (item_id,)).fetchone()
        if not row:
            raise HTTPException(404, {"code": "notFound"})
        if staff["office"] != "admin" and row["office"] != staff["office"]:
            raise HTTPException(403, {"code": "notYourOffice"})  # offices can only answer their own items
        conn.execute("UPDATE speakup_items SET status = ?, response = ?, updated_at = datetime('now') WHERE id = ?",
                     (data.status, enc(data.response), item_id))
    return {"ok": True}
