"""
Sign up, sign in, sign out, "who am I", and the Outlook agreement.

Security checklist items handled here:
 6  server-side auth: every protected route checks the session cookie on the server
 7  lock record access: a user can only read/change their own account
 8  block field tampering: role/office/consent can't be changed through other fields
 9  secure session cookies: HttpOnly + SameSite=Strict (+ Secure when served over HTTPS)
10  hashed passwords (see security.py)
11  rate-limited login
12  bot protection: a hidden "website" field that humans never fill + rate limits
14  validate all input (Pydantic models below)
17  trim API responses: we only send back the fields the website needs
"""
import hmac
import os
import re
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import ConfigDict, BaseModel, Field, field_validator

from .db import connect
from .offices import OFFICE_KEYS
from .security import (
    SESSION_COOKIE, auth_requests, hash_password, login_failures, new_session_token,
    password_problems, session_expiry, token_hash, verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"  # set true when using HTTPS
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[A-Za-z]{2,}$")


# ------------------------------------------------------------------ input models
class RegisterIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=120)
    password: str = Field(max_length=200)
    role: Literal["student", "staff"]
    office: Optional[str] = Field(default=None, max_length=40)
    staff_code: str = Field(default="", max_length=64)  # required to create a staff account
    remember: bool = False
    website: str = ""  # honeypot: must stay empty

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not re.fullmatch(r"[\w؀-ۿ' .\-]{2,80}", v):
            raise ValueError("invalid name")
        return v

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("invalid email")
        return v


def is_aui_email(email: str) -> bool:
    """Baousala is for the AUI community only: accounts need an @aui.ma email."""
    return email.endswith("@aui.ma") and bool(EMAIL_RE.match(email))


class LoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    email: str = Field(max_length=120)
    password: str = Field(max_length=200)
    role: Literal["student", "staff"]
    remember: bool = False
    website: str = ""


class MicrosoftDemoIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    email: str = Field(max_length=120)
    full_name: str = Field(min_length=2, max_length=80)
    role: Literal["student", "staff"]
    office: Optional[str] = Field(default=None, max_length=40)
    staff_code: str = Field(default="", max_length=64)
    remember: bool = False


class ConsentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")  # unknown fields are refused (no field tampering)
    outlook: bool


# ------------------------------------------------------------------ helpers
def public_user(row) -> dict:
    """Only what the website needs. Never the password hash."""
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "role": row["role"],
        "office": row["office"],
        "provider": row["provider"],
        "consent_outlook": None if row["consent_outlook"] is None else bool(row["consent_outlook"]),
        "language": row["language"],
        "created_at": row["created_at"],
    }


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def check_rate(request: Request) -> None:
    ip = client_ip(request)
    wait = auth_requests.blocked(ip)
    if wait:
        raise HTTPException(429, {"code": "tooMany", "wait": wait})
    auth_requests.hit(ip)


def start_session(response: Response, user_id: int, remember: bool, request: Request | None = None) -> None:
    token = new_session_token()
    expires = session_expiry(remember)
    agent = (request.headers.get("user-agent", "") if request else "")[:200]
    with connect() as conn:
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)",
            (token_hash(token), user_id, expires.isoformat(), agent),
        )
    response.set_cookie(
        SESSION_COOKIE, token,
        max_age=int((expires - datetime.now(timezone.utc)).total_seconds()) if remember else None,
        httponly=True, samesite="strict", secure=COOKIE_SECURE, path="/",
    )


def check_staff_code(request: Request, code: str) -> None:
    """Only people with the secret invite code (kept in backend/.env) can create a staff account."""
    expected = os.getenv("STAFF_INVITE_CODE", "")
    key = f"staffcode|{client_ip(request)}"
    wait = login_failures.blocked(key)
    if wait:
        raise HTTPException(429, {"code": "tooMany", "wait": wait})
    if not expected or not hmac.compare_digest(code.strip().upper(), expected.upper()):
        login_failures.hit(key)  # 5 wrong codes -> 15 minutes wait
        raise HTTPException(403, {"code": "staffCode"})
    login_failures.reset(key)


def check_office(role: str, office: Optional[str]) -> Optional[str]:
    if role == "student":
        return None
    if office == "admin" or office in OFFICE_KEYS:
        return office
    raise HTTPException(422, {"code": "office"})


def current_user(request: Request):
    """Dependency: the signed-in user, checked on the SERVER from the session cookie."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(401, {"code": "notSignedIn"})
    with connect() as conn:
        row = conn.execute(
            """SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
               WHERE s.token_hash = ? AND s.expires_at > ?""",
            (token_hash(token), datetime.now(timezone.utc).isoformat()),
        ).fetchone()
    if not row:
        raise HTTPException(401, {"code": "notSignedIn"})
    return row


def require_staff(user=Depends(current_user)):
    if user["role"] != "staff":
        raise HTTPException(403, {"code": "staffOnly"})
    return user


# ------------------------------------------------------------------ routes
@router.post("/register")
def register(data: RegisterIn, request: Request, response: Response):
    check_rate(request)
    if data.website:  # a bot filled the hidden field
        raise HTTPException(400, {"code": "bot"})
    if not is_aui_email(data.email):
        raise HTTPException(422, {"code": "auiEmail"})
    problems = password_problems(data.password, data.email, data.full_name)
    if problems:
        raise HTTPException(422, {"code": "password", "problems": problems})
    office = check_office(data.role, data.office)
    if data.role == "staff":
        check_staff_code(request, data.staff_code)
    with connect() as conn:
        if conn.execute("SELECT 1 FROM users WHERE email = ?", (data.email,)).fetchone():
            raise HTTPException(409, {"code": "emailTaken"})
        cur = conn.execute(
            "INSERT INTO users (email, full_name, password_hash, provider, role, office) VALUES (?, ?, ?, 'password', ?, ?)",
            (data.email, data.full_name, hash_password(data.password), data.role, office),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    start_session(response, row["id"], data.remember, request)
    return {"user": public_user(row)}


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response):
    check_rate(request)
    if data.website:
        raise HTTPException(400, {"code": "bot"})
    email = data.email.strip().lower()
    key = f"{client_ip(request)}|{email}"
    wait = login_failures.blocked(key)
    if wait:
        raise HTTPException(429, {"code": "tooMany", "wait": wait})
    with connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    # Same message for "no such email" and "wrong password", so nobody can test which emails exist.
    if not row or row["provider"] != "password" or not verify_password(data.password, row["password_hash"]):
        login_failures.hit(key)
        if row and row["provider"] == "microsoft_demo":
            raise HTTPException(401, {"code": "useMicrosoft"})
        raise HTTPException(401, {"code": "badCredentials"})
    if row["role"] != data.role:
        raise HTTPException(403, {"code": "wrongRole", "role": row["role"]})
    login_failures.reset(key)
    start_session(response, row["id"], data.remember, request)
    return {"user": public_user(row)}


@router.post("/microsoft-demo")
def microsoft_demo(data: MicrosoftDemoIn, request: Request, response: Response):
    """
    DEMO of "Sign in with Microsoft". Real Microsoft 365 sign-in needs AUI IT to approve
    the app, so for the hackathon this creates/opens an account linked to the sample AUI inbox.
    """
    check_rate(request)
    email = data.email.strip().lower()
    if not is_aui_email(email):
        raise HTTPException(422, {"code": "auiEmail"})
    office = check_office(data.role, data.office)
    with connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if row and row["provider"] != "microsoft_demo":
            raise HTTPException(409, {"code": "usePassword"})
        if row and row["role"] != data.role:
            raise HTTPException(403, {"code": "wrongRole", "role": row["role"]})
        if not row:
            if data.role == "staff":
                check_staff_code(request, data.staff_code)
            name = " ".join(data.full_name.split())[:80]
            cur = conn.execute(
                "INSERT INTO users (email, full_name, provider, role, office) VALUES (?, ?, 'microsoft_demo', ?, ?)",
                (email, name, data.role, office),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    start_session(response, row["id"], data.remember, request)
    return {"user": public_user(row)}


@router.post("/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with connect() as conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(token),))
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@router.get("/me")
def me(user=Depends(current_user)):
    return {"user": public_user(user)}


@router.post("/consent")
def consent(data: ConsentIn, user=Depends(current_user)):
    # Only the signed-in user's own row is changed (item 7).
    with connect() as conn:
        conn.execute("UPDATE users SET consent_outlook = ? WHERE id = ?", (1 if data.outlook else 0, user["id"]))
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return {"user": public_user(row)}
