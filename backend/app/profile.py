"""
Profile (like a Google Account page, limited to what Baousala needs):
 - Personal info: name, language
 - Security: change password, see signed-in devices, sign out everywhere else
 - Data & privacy: download all my data, delete my account (Outlook access uses /api/auth/consent)
Every route only touches the signed-in user's own data (checklist item 7).
"""
import json
import re
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import ConfigDict, BaseModel, Field, field_validator

from .auth import current_user, public_user
from .crypto import dec
from .db import connect
from .security import SESSION_COOKIE, hash_password, login_failures, password_problems, token_hash, verify_password

router = APIRouter(prefix="/api/profile", tags=["profile"])


class ProfileIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    full_name: str = Field(min_length=2, max_length=80)
    language: Literal["en", "fr", "ar"]

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not re.fullmatch(r"[\w؀-ۿ' .\-]{2,80}", v):
            raise ValueError("invalid name")
        return v


class PasswordIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    current: str = Field(max_length=200)
    new: str = Field(max_length=200)


class DeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    password: str = Field(default="", max_length=200)
    confirm: str = Field(max_length=40)


def device_name(agent: str) -> str:
    a = agent.lower()
    browser = next((n for k, n in [("edg/", "Edge"), ("opr/", "Opera"), ("firefox", "Firefox"), ("chrome", "Chrome"), ("safari", "Safari")] if k in a), "Browser")
    os_ = next((n for k, n in [("windows", "Windows"), ("android", "Android"), ("iphone", "iPhone"), ("ipad", "iPad"), ("mac os", "macOS"), ("linux", "Linux")] if k in a), "")
    return f"{browser} on {os_}" if os_ else browser


@router.patch("")
def update_profile(data: ProfileIn, user=Depends(current_user)):
    with connect() as conn:
        conn.execute("UPDATE users SET full_name = ?, language = ? WHERE id = ?", (data.full_name, data.language, user["id"]))
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return {"user": public_user(row)}


@router.post("/password")
def change_password(data: PasswordIn, request: Request, user=Depends(current_user)):
    if user["provider"] != "password":
        raise HTTPException(400, {"code": "microsoftAccount"})
    key = f"pwchange|{user['id']}"
    wait = login_failures.blocked(key)
    if wait:
        raise HTTPException(429, {"code": "tooMany", "wait": wait})
    if not verify_password(data.current, user["password_hash"]):
        login_failures.hit(key)
        raise HTTPException(401, {"code": "badCurrent"})
    problems = password_problems(data.new, user["email"], user["full_name"])
    if data.new == data.current:
        problems.append("same")
    if problems:
        raise HTTPException(422, {"code": "password", "problems": problems})
    current = token_hash(request.cookies.get(SESSION_COOKIE, ""))
    with connect() as conn:
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(data.new), user["id"]))
        # Changing the password signs out every OTHER device, like Google does.
        conn.execute("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", (user["id"], current))
    login_failures.reset(key)
    return {"ok": True}


@router.get("/sessions")
def sessions(request: Request, user=Depends(current_user)):
    current = token_hash(request.cookies.get(SESSION_COOKIE, ""))
    with connect() as conn:
        rows = conn.execute(
            "SELECT token_hash, created_at, expires_at, user_agent FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC",
            (user["id"], datetime.now(timezone.utc).isoformat()),
        ).fetchall()
    # We never send the token hashes to the browser, only a description of each device.
    return {"sessions": [{"device": device_name(r["user_agent"]), "created_at": r["created_at"], "expires_at": r["expires_at"],
                          "current": r["token_hash"] == current} for r in rows]}


@router.post("/sessions/logout-others")
def logout_others(request: Request, user=Depends(current_user)):
    current = token_hash(request.cookies.get(SESSION_COOKIE, ""))
    with connect() as conn:
        cur = conn.execute("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", (user["id"], current))
    return {"signed_out": cur.rowcount}


@router.get("/export")
def export(user=Depends(current_user)):
    """Download everything Baousala stores about you (anonymous Speak Up messages can't be linked to you, so they are not included)."""
    uid = user["id"]
    with connect() as conn:
        q = lambda sql: [dict(r) for r in conn.execute(sql, (uid,)).fetchall()]  # noqa: E731
        data = {
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "account": public_user(user) | {"created_at": user["created_at"]},
            "interests": q("SELECT keys_json AS interests, other, updated_at FROM interests WHERE user_id = ?"),
            "schedule": q("SELECT kind, title, days, start_time, end_time, building, room FROM schedule_items WHERE user_id = ?"),
            "speak_up_signed": q("SELECT type, category, place, detail, office, text, status, response, created_at FROM speakup_items WHERE user_id = ?"),
            "feedback": q("SELECT section, kind, message, status, created_at FROM feedback WHERE user_id = ?"),
            "sessions": q("SELECT created_at, expires_at, user_agent FROM sessions WHERE user_id = ?"),
        }
    for row in data["speak_up_signed"]:
        row.update({k: dec(row[k]) for k in ("detail", "text", "response")})
    for row in data["feedback"]:
        row["message"] = dec(row["message"])
    for i in data["interests"]:
        i["interests"] = json.loads(i["interests"])
    return JSONResponse(data, headers={"Content-Disposition": 'attachment; filename="baousala-my-data.json"'})


@router.delete("")
def delete_account(data: DeleteIn, response: Response, user=Depends(current_user)):
    if data.confirm.strip().upper() != "DELETE":
        raise HTTPException(422, {"code": "confirm"})
    if user["provider"] == "password" and not verify_password(data.password, user["password_hash"]):
        raise HTTPException(401, {"code": "badCurrent"})
    with connect() as conn:
        # Signed Speak Up messages and feedback are deleted too. Anonymous ones were never linked to the account.
        conn.execute("DELETE FROM speakup_items WHERE user_id = ?", (user["id"],))
        conn.execute("DELETE FROM feedback WHERE user_id = ?", (user["id"],))
        conn.execute("DELETE FROM users WHERE id = ?", (user["id"],))  # sessions, interests, schedule, votes: ON DELETE CASCADE
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"deleted": True}
