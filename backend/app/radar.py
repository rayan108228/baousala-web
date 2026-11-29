"""
Opportunity Radar.

- The student picks interests (or "Other" + their own words).
- Baousala reads the inbox (for the hackathon: the sample AUI inbox in data/sample_inbox.json,
  built from real announcements with names removed) and marks the emails that match as Important,
  with an importance level (high / medium / low) and a short reason.
- Matching is done by Gemini. If Gemini is busy, a simple keyword match is used instead.
- Results are cached per user, so we don't call the AI again until the interests change.

Only students who ticked the Outlook agreement can use it (checked here, on the server).
"""
import hashlib
import json
import os
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from google import genai
from google.genai import types
from pydantic import ConfigDict, BaseModel, Field

from .auth import current_user
from .db import connect

router = APIRouter(prefix="/api/radar", tags=["radar"])
INBOX_FILE = Path(__file__).resolve().parents[1] / "data" / "sample_inbox.json"
MODELS = ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"]

# Interests based on what AUI offers (Catalog 2025-2026, Student Handbook 2026-2027, aui.ma).
# "kw" = keywords used by the backup matcher when the AI is not available.
INTERESTS = {
    "exchange": {"kw": ["exchange", "study abroad", "oip", "international programs", "erasmus", "semester abroad"]},
    "internships": {"kw": ["internship", "stage", "job", "recruit", "career", "cv", "position", "employ", "hr"]},
    "entrepreneurship": {"kw": ["entrepreneur", "startup", "hult", "venture", "incubat", "business idea", "pitch"]},
    "hackathons": {"kw": ["hackathon", "coding", "prototype", "github", "developer", "software"]},
    "competitions": {"kw": ["competition", "prize", "contest", "challenge", "award", "win"]},
    "ai_tech": {"kw": ["ai", "artificial intelligence", "machine learning", "data", "cloud", "cyber", "devops", "software", "tech"]},
    "robotics": {"kw": ["robot", "mechatronic", "engineering", "hardware"]},
    "academic_support": {"kw": ["review session", "tutoring", "ta ", "exam", "study", "writing center", "oasp", "practice"]},
    "research": {"kw": ["research", "capstone", "conference", "thesis", "presentation"]},
    "clubs": {"kw": ["club", "student activities", "member", "sga", "organization"]},
    "volunteering": {"kw": ["volunteer", "community", "outreach", "charity", "service learning"]},
    "sports": {"kw": ["sport", "athletic", "gym", "tournament", "fitness", "football", "basketball"]},
    "arts_culture": {"kw": ["art", "music", "cultur", "theater", "theatre", "film", "photography", "origami"]},
    "workshops": {"kw": ["workshop", "certified", "certificate", "training", "seminar", "webinar"]},
    "scholarships": {"kw": ["scholarship", "financial aid", "fully-funded", "grant", "fellowship"]},
    "housing_deadlines": {"kw": ["housing", "room", "residence", "dorm", "registration", "intersession", "deadline", "confirm"]},
    "wellness": {"kw": ["wellness", "counsel", "health", "mental", "wellbeing"]},
    "leadership": {"kw": ["leadership", "sga", "town hall", "dean", "ambassador"]},
    "talks": {"kw": ["talk", "speech", "panel", "discussion", "guest", "lecture", "conference"]},
    "library": {"kw": ["library", "m6l", "study space", "books"]},
}


def load_inbox() -> dict:
    # The sample inbox is built from real AUI emails, so it is not in the public repository.
    # Without it the Radar simply shows an empty inbox instead of crashing.
    if not INBOX_FILE.exists():
        return {"version": 0, "emails": []}
    return json.loads(INBOX_FILE.read_text(encoding="utf-8"))


def init_tables():
    with connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS interests (
                user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                keys_json  TEXT NOT NULL,
                other      TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS radar_cache (
                user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                cache_key   TEXT NOT NULL,
                result_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS radar_seen (
                user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                email_id TEXT NOT NULL,
                PRIMARY KEY (user_id, email_id)
            );
            """
        )


def require_consent(user=Depends(current_user)):
    if not user["consent_outlook"]:
        raise HTTPException(403, {"code": "noConsent"})
    return user


def get_interests(user_id: int) -> tuple[list[str], str]:
    with connect() as conn:
        row = conn.execute("SELECT keys_json, other FROM interests WHERE user_id = ?", (user_id,)).fetchone()
    return (json.loads(row["keys_json"]), row["other"]) if row else ([], "")


# ------------------------------------------------------------------ matching
class Localized(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    en: str
    fr: str
    ar: str


class EmailMatch(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    id: str
    matched: list[str]
    importance: Literal["high", "medium", "low"]
    why: Localized
    summary: Localized


def keyword_match(emails: list[dict], keys: list[str], other: str) -> list[dict]:
    out = []
    for e in emails:
        text = f" {e['subject']} {e['body']} ".lower()
        matched = [k for k in keys if any(w in text for w in INTERESTS[k]["kw"])]
        if other and any(w in text for w in other.lower().split() if len(w) > 3):
            matched.append("other")
        imp = "high" if len(matched) >= 2 else "medium" if matched else "low"
        first = e["body"].split("\n\n")[1] if "\n\n" in e["body"] else e["body"]
        short = first[:220].rsplit(" ", 1)[0] + "…" if len(first) > 220 else first
        why = "Matches your interests." if matched else "General announcement."
        out.append({"id": e["id"], "matched": matched, "importance": imp,
                    "why": {"en": why, "fr": why, "ar": why}, "summary": {"en": short, "fr": short, "ar": short}})
    return out


def ai_match(emails: list[dict], keys: list[str], other: str) -> list[dict]:
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    today = datetime.now().strftime("%A %d %B %Y")
    listing = "\n\n".join(
        f"ID: {e['id']}\nFROM: {e['from']}\nSUBJECT: {e['subject']}\nDEADLINE: {e['deadline'] or 'none'}\n"
        f"DATES: {', '.join(ev['start'][:16] for ev in e['events'])}\nBODY:\n{e['body']}"
        for e in emails
    )
    prompt = f"""Today is {today}. You help an Al Akhawayn University student find the emails that matter to them.

The student's interests (keys): {', '.join(keys) or 'none'}
The student's own words ("other"): {other or 'none'}

For EVERY email below return:
- matched: the interest keys from the list above that this email is clearly relevant to (use "other" if it matches the student's own words). Empty list if none.
- importance for THIS student: "high" = clearly matches their interests AND has a real opportunity or a deadline/date soon; "medium" = related to their interests or useful for most students (e.g. registration or housing deadlines); "low" = not related.
- why: one short sentence explaining why it matters to this student (or that it is general information), in English (en), French (fr) and Arabic (ar).
- summary: one short sentence summarizing the email with its key date, in en, fr and ar.
Use only facts written in the emails.

EMAILS:

{listing}"""
    last = None
    for model in MODELS:
        try:
            cfg = types.GenerateContentConfig(
                temperature=0.1, response_mime_type="application/json", response_schema=list[EmailMatch],
            )
            if "lite" not in model:
                cfg.thinking_config = types.ThinkingConfig(thinking_level="low")
            res = client.models.generate_content(model=model, contents=prompt, config=cfg)
            data = [m.model_dump() for m in res.parsed]
            known = set(keys) | {"other"}
            ids = {e["id"] for e in emails}
            data = [{**m, "matched": [k for k in m["matched"] if k in known]} for m in data if m["id"] in ids]
            if len(data) == len(emails):
                return data
        except Exception as e:
            last = e
    raise RuntimeError(f"AI matching failed: {last}")


def compute_matches(user_id: int, keys: list[str], other: str) -> tuple[list[dict], str]:
    inbox = load_inbox()
    cache_key = hashlib.sha256(json.dumps([inbox["version"], sorted(keys), other]).encode()).hexdigest()
    with connect() as conn:
        row = conn.execute("SELECT cache_key, result_json FROM radar_cache WHERE user_id = ?", (user_id,)).fetchone()
    if row and row["cache_key"] == cache_key:
        cached = json.loads(row["result_json"])
        return cached["matches"], cached["engine"]
    try:
        matches, engine = ai_match(inbox["emails"], keys, other), "ai"
    except Exception:
        matches, engine = keyword_match(inbox["emails"], keys, other), "keywords"
    if engine == "ai":  # only cache good AI results; keyword results are recomputed next time
        with connect() as conn:
            conn.execute(
                "INSERT INTO radar_cache (user_id, cache_key, result_json) VALUES (?, ?, ?) "
                "ON CONFLICT(user_id) DO UPDATE SET cache_key = excluded.cache_key, result_json = excluded.result_json",
                (user_id, cache_key, json.dumps({"matches": matches, "engine": engine})),
            )
    return matches, engine


def build_items(user_id: int) -> dict:
    keys, other = get_interests(user_id)
    inbox = load_inbox()
    if not keys and not other:
        return {"interests": [], "other": "", "items": [], "engine": None}
    matches, engine = compute_matches(user_id, keys, other)
    by_id = {m["id"]: m for m in matches}
    with connect() as conn:
        seen = {r["email_id"] for r in conn.execute("SELECT email_id FROM radar_seen WHERE user_id = ?", (user_id,))}
    items = []
    for e in inbox["emails"]:
        m = by_id.get(e["id"], {"matched": [], "importance": "low", "why": None, "summary": None})
        important = bool(m["matched"]) and m["importance"] in ("high", "medium")
        items.append({**e, **{k: m[k] for k in ("matched", "importance", "why", "summary")}, "important": important, "seen": e["id"] in seen})
    return {"interests": keys, "other": other, "items": items, "engine": engine}


# ------------------------------------------------------------------ routes
class InterestsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    interests: list[str] = Field(default_factory=list, max_length=len(INTERESTS))
    other: str = Field(default="", max_length=120)


class SeenIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    ids: list[str] = Field(max_length=50)


@router.get("/options")
def options(user=Depends(current_user)):
    return {"interests": list(INTERESTS.keys())}


@router.get("")
def radar(user=Depends(require_consent)):
    return build_items(user["id"])


@router.put("/interests")
def save_interests(data: InterestsIn, user=Depends(require_consent)):
    keys = [k for k in dict.fromkeys(data.interests) if k in INTERESTS]  # ignore unknown keys (no tampering)
    other = " ".join(data.other.split())
    with connect() as conn:
        conn.execute(
            "INSERT INTO interests (user_id, keys_json, other, updated_at) VALUES (?, ?, ?, datetime('now')) "
            "ON CONFLICT(user_id) DO UPDATE SET keys_json = excluded.keys_json, other = excluded.other, updated_at = excluded.updated_at",
            (user["id"], json.dumps(keys), other),
        )
    return build_items(user["id"])


@router.post("/seen")
def mark_seen(data: SeenIn, user=Depends(require_consent)):
    valid = {e["id"] for e in load_inbox()["emails"]}
    with connect() as conn:
        conn.executemany(
            "INSERT OR IGNORE INTO radar_seen (user_id, email_id) VALUES (?, ?)",
            [(user["id"], i) for i in data.ids if i in valid],
        )
    return {"ok": True}


@router.get("/summary")
def summary(user=Depends(current_user)):
    """For the notification bell: important matches the student hasn't seen yet."""
    if not user["consent_outlook"]:
        return {"enabled": False, "unseen": []}
    keys, other = get_interests(user["id"])
    if not keys and not other:
        return {"enabled": True, "needsInterests": True, "unseen": []}
    data = build_items(user["id"])
    unseen = [
        {"id": i["id"], "subject": i["subject"], "importance": i["importance"], "deadline": i["deadline"]}
        for i in data["items"] if i["important"] and not i["seen"]
    ]
    return {"enabled": True, "unseen": unseen}
