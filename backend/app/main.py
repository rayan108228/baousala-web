r"""
Baousala server (Python + FastAPI).

The website (React) never talks to Gemini directly. It asks THIS server,
and this server keeps the secret API key hidden in the .env file.

Run it with:   .venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
(from inside the "backend" folder)
"""
import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

# Read the secret settings from backend/.env into environment variables.
load_dotenv()

from .ask import router as ask_router  # noqa: E402
from .auth import router as auth_router  # noqa: E402
from .rag import KB  # noqa: E402
from .radar import init_tables as init_radar_tables, router as radar_router  # noqa: E402
from .schedule import init_tables as init_schedule_tables, router as schedule_router  # noqa: E402
from .speakup import init_tables as init_speakup_tables, router as speakup_router  # noqa: E402
from .feedback import init_tables as init_feedback_tables, router as feedback_router  # noqa: E402
from .profile import router as profile_router  # noqa: E402
from .db import connect, init_db  # noqa: E402
from .offices import OFFICES  # noqa: E402

# Websites allowed to call the API (dev server 5173 and the production preview 4173).
FRONTEND_ORIGINS = [o.strip() for o in os.getenv("FRONTEND_ORIGIN", "http://localhost:5173,http://localhost:4173").split(",") if o.strip()]
FORCE_HTTPS = os.getenv("FORCE_HTTPS", "false").lower() == "true"  # turn on when the app is hosted with HTTPS
MAX_BODY = 64 * 1024  # 64 KB: plenty for any form; there are no file uploads in Baousala


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    init_radar_tables()
    init_schedule_tables()
    init_speakup_tables()
    init_feedback_tables()
    with connect() as conn:  # remove expired sessions
        conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (datetime.now(timezone.utc).isoformat(),))
    KB.load()  # Ask Baousala's knowledge base (if it has been built)
    yield


app = FastAPI(title="Baousala API", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

# Only our own website is allowed to call this server from a browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "X-Requested-With"],
)


@app.middleware("http")
async def csrf_and_headers(request: Request, call_next):
    # Force HTTPS when hosted (item 19). Behind a proxy, the original scheme is in X-Forwarded-Proto.
    if FORCE_HTTPS and request.headers.get("x-forwarded-proto", request.url.scheme) != "https":
        return RedirectResponse(str(request.url.replace(scheme="https")), status_code=308)
    # Refuse oversized requests (item 16: no uploads, small forms only)
    if int(request.headers.get("content-length") or 0) > MAX_BODY:
        return JSONResponse({"detail": {"code": "tooLarge"}}, status_code=413)
    # Anti-forgery: every request that changes something must carry our custom header.
    # Other websites cannot add this header to a request sent with your cookies.
    if request.method in ("POST", "PUT", "PATCH", "DELETE") and request.url.path.startswith("/api/"):
        if request.headers.get("X-Requested-With") != "baousala":
            return JSONResponse({"detail": {"code": "csrf"}}, status_code=403)

    response = await call_next(request)
    # Standard security headers on every answer (checklist item 18)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(self)"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    if FORCE_HTTPS:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    # Don't echo the raw input back; just say which fields are wrong (item 17).
    fields = sorted({str(e["loc"][-1]) for e in exc.errors() if e.get("loc")})
    return JSONResponse({"detail": {"code": "invalid", "fields": fields}}, status_code=422)


@app.exception_handler(Exception)
async def server_error(request: Request, exc: Exception):
    # Never send stack traces or internal details to the browser (item 17).
    return JSONResponse({"detail": {"code": "server"}}, status_code=500)


app.include_router(auth_router)
app.include_router(ask_router)
app.include_router(radar_router)
app.include_router(schedule_router)
app.include_router(speakup_router)
app.include_router(feedback_router)
app.include_router(profile_router)


@app.get("/api/health")
def health():
    """A tiny check that the server is running.
    It says whether the Gemini key is loaded, but NEVER shows the key itself."""
    return {"status": "ok", "gemini_key_loaded": bool(os.getenv("GEMINI_API_KEY"))}


@app.get("/api/meta/offices")
def offices():
    return {"offices": [{"key": o["key"], "name": o["name"]} for o in OFFICES]}
