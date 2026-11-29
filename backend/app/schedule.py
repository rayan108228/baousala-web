"""
Schedule Check.

The student adds their weekly schedule (American system):
   days written with letters  M T W R F S U  (R = Thursday, S = Saturday, U = Sunday)
   so "MWF" = Monday, Wednesday, Friday and "TR" = Tuesday, Thursday.
Each entry has a type (class, TA session, meeting, other), a time, a building and a room.

Then we compare it with the events from the student's inbox (Opportunity Radar) that must be
attended in person, and report:
   - "clash":    the event and the class happen at the same time
   - "possible": an all-day event on a day with a class (the student may still go before/after)
   - "tight":    less than 10 minutes between the class and the event, in different buildings
Each conflict carries the importance of the event for this student (from the Radar).
"""
import re
from datetime import date, datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import ConfigDict, BaseModel, Field, field_validator, model_validator

from .auth import current_user
from .db import connect
from .radar import build_items, get_interests, load_inbox

router = APIRouter(prefix="/api/schedule", tags=["schedule"])

DAY_LETTERS = "MTWRFSU"          # Monday=0 ... Sunday=6, like Python's date.weekday()
TIGHT_MINUTES = 10
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def init_tables():
    with connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schedule_items (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                kind       TEXT NOT NULL CHECK (kind IN ('class', 'ta', 'meeting', 'other')),
                title      TEXT NOT NULL,
                days       TEXT NOT NULL,
                start_time TEXT NOT NULL,
                end_time   TEXT NOT NULL,
                building   TEXT NOT NULL DEFAULT '',
                room       TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )


# ------------------------------------------------------------------ input
class ItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    kind: Literal["class", "ta", "meeting", "other"]
    title: str = Field(min_length=1, max_length=60)
    days: str = Field(min_length=1, max_length=7)
    start: str
    end: str
    building: str = Field(default="", max_length=30)
    room: str = Field(default="", max_length=20)

    @field_validator("title", "building", "room")
    @classmethod
    def clean_text(cls, v: str) -> str:
        return " ".join(v.split())

    @field_validator("days")
    @classmethod
    def clean_days(cls, v: str) -> str:
        v = v.upper()
        if any(c not in DAY_LETTERS for c in v):
            raise ValueError("days must use the letters MTWRFSU")
        return "".join(c for c in DAY_LETTERS if c in v)  # keep the usual order, no duplicates

    @field_validator("start", "end")
    @classmethod
    def check_time(cls, v: str) -> str:
        if not TIME_RE.match(v):
            raise ValueError("time must be HH:MM")
        return v

    @model_validator(mode="after")
    def end_after_start(self):
        if self.end <= self.start:
            raise ValueError("end must be after start")
        return self


def row_to_item(r) -> dict:
    return {"id": r["id"], "kind": r["kind"], "title": r["title"], "days": r["days"],
            "start": r["start_time"], "end": r["end_time"], "building": r["building"], "room": r["room"]}


# ------------------------------------------------------------------ the conflict logic
def minutes(hhmm: str) -> int:
    """'14:30' -> 870 minutes after midnight. Easier to compare than text."""
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def overlap(a_start: int, a_end: int, b_start: int, b_end: int) -> bool:
    """Two time bars on a line overlap if each one starts before the other one ends."""
    return a_start < b_end and b_start < a_end


def gap(a_start: int, a_end: int, b_start: int, b_end: int) -> int:
    """Minutes between two time bars that don't overlap."""
    return b_start - a_end if a_end <= b_start else a_start - b_end


def same_place(item: dict, event: dict) -> bool:
    b = (item.get("building") or "").lower()
    eb = (event.get("building") or "").lower()
    return bool(b) and b == eb


def event_days(ev: dict):
    """Split an event into one piece per calendar day: (date, start_minute, end_minute, all_day)."""
    start = datetime.fromisoformat(ev["start"])
    end = datetime.fromisoformat(ev["end"])
    day = start.date()
    while day <= end.date():
        if ev.get("all_day"):
            yield day, 0, 24 * 60, True
        else:
            s = start.hour * 60 + start.minute if day == start.date() else 0
            e = end.hour * 60 + end.minute if day == end.date() else 24 * 60
            if e > s:
                yield day, s, e, False
        day += timedelta(days=1)


def find_conflicts(items: list[dict], emails: list[dict], today: date) -> list[dict]:
    conflicts = []
    for email in emails:
        for ev in email["events"]:
            if not ev.get("attend"):
                continue  # online forms and information emails can't clash with a class
            for day, ev_s, ev_e, all_day in event_days(ev):
                if day < today:
                    continue
                letter = DAY_LETTERS[day.weekday()]
                for it in items:
                    if letter not in it["days"]:
                        continue
                    c_s, c_e = minutes(it["start"]), minutes(it["end"])
                    if all_day:
                        severity = "possible"
                    elif overlap(c_s, c_e, ev_s, ev_e):
                        severity = "clash"
                    elif gap(c_s, c_e, ev_s, ev_e) < TIGHT_MINUTES and not same_place(it, ev):
                        severity = "tight"
                    else:
                        continue
                    conflicts.append({
                        "email_id": email["id"], "subject": email["subject"], "from": email["from"],
                        "event_title": ev["title"], "date": day.isoformat(),
                        "event_start": None if all_day else f"{ev_s // 60:02d}:{ev_s % 60:02d}",
                        "event_end": None if all_day else f"{min(ev_e, 1439) // 60:02d}:{min(ev_e, 1439) % 60:02d}",
                        "all_day": all_day, "location": ev.get("location"),
                        "item": it, "severity": severity,
                    })
    order = {"clash": 0, "tight": 1, "possible": 2}
    conflicts.sort(key=lambda c: (order[c["severity"]], c["date"]))  # real clashes first
    return conflicts


# ------------------------------------------------------------------ routes
def user_items(user_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM schedule_items WHERE user_id = ? ORDER BY start_time", (user_id,)
        ).fetchall()
    return [row_to_item(r) for r in rows]


@router.get("")
def get_schedule(user=Depends(current_user)):
    items = user_items(user["id"])
    consent = bool(user["consent_outlook"])
    if not consent:
        return {"items": items, "consent": False, "conflicts": [], "events": [], "rated": False}

    emails = load_inbox()["emails"]
    # Importance of each event for THIS student comes from the Radar (if they chose interests).
    keys, other = get_interests(user["id"])
    rated = bool(keys or other)
    importance = {}
    if rated:
        for it in build_items(user["id"])["items"]:
            importance[it["id"]] = {"importance": it["importance"], "matched": it["matched"], "important": it["important"]}
    conflicts = find_conflicts(items, emails, date.today())
    for c in conflicts:
        c.update(importance.get(c["email_id"], {"importance": None, "matched": [], "important": False}))
    events = [
        {"email_id": e["id"], "subject": e["subject"], **ev, **importance.get(e["id"], {"importance": None})}
        for e in emails for ev in e["events"] if ev.get("attend")
    ]
    return {"items": items, "consent": True, "conflicts": conflicts, "events": events, "rated": rated}


@router.post("")
def add_item(data: ItemIn, user=Depends(current_user)):
    with connect() as conn:
        count = conn.execute("SELECT COUNT(*) FROM schedule_items WHERE user_id = ?", (user["id"],)).fetchone()[0]
        if count >= 40:
            raise HTTPException(400, {"code": "tooManyItems"})
        conn.execute(
            "INSERT INTO schedule_items (user_id, kind, title, days, start_time, end_time, building, room) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (user["id"], data.kind, data.title, data.days, data.start, data.end, data.building, data.room),
        )
    return get_schedule(user)


@router.put("/{item_id}")
def update_item(item_id: int, data: ItemIn, user=Depends(current_user)):
    with connect() as conn:
        # "AND user_id = ?" makes sure students can only change THEIR OWN entries (item 7).
        cur = conn.execute(
            "UPDATE schedule_items SET kind=?, title=?, days=?, start_time=?, end_time=?, building=?, room=? WHERE id = ? AND user_id = ?",
            (data.kind, data.title, data.days, data.start, data.end, data.building, data.room, item_id, user["id"]),
        )
    if cur.rowcount == 0:
        raise HTTPException(404, {"code": "notFound"})
    return get_schedule(user)


@router.delete("/{item_id}")
def delete_item(item_id: int, user=Depends(current_user)):
    with connect() as conn:
        cur = conn.execute("DELETE FROM schedule_items WHERE id = ? AND user_id = ?", (item_id, user["id"]))
    if cur.rowcount == 0:
        raise HTTPException(404, {"code": "notFound"})
    return get_schedule(user)
