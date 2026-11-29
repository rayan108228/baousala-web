"""
Passwords, sessions and login rate limits.
"""
import hashlib
import hmac
import re
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

# ---------------------------------------------------------------- passwords (item 10)
# scrypt is a slow, salted hash built into Python. Even if someone stole the
# database, they could not read the passwords.
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored or not stored.startswith("scrypt$"):
        # Do the same amount of work so attackers can't time the answer.
        hashlib.scrypt(b"x", salt=b"0" * 16, n=_N, r=_R, p=_P, dklen=32)
        return False
    _, salt_hex, digest_hex = stored.split("$")
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=_N, r=_R, p=_P, dklen=32)
    return hmac.compare_digest(digest.hex(), digest_hex)


# Rules like Google's: 8+ characters with a mix of letters, numbers and symbols,
# not too common, not containing your name or email.
COMMON = {
    "password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123",
    "azerty123", "iloveyou", "admin123", "welcome1", "abc12345", "motdepasse", "aui12345",
    "alakhawayn", "ifrane123", "morocco123", "maroc123", "p@ssw0rd", "passw0rd", "qwertyuiop",
}


def password_problems(password: str, email: str = "", full_name: str = "") -> list[str]:
    """Return the list of rules the password does NOT meet (empty list = good password)."""
    problems = []
    if len(password) < 8:
        problems.append("length")
    if len(password) > 100:
        problems.append("tooLong")
    if not re.search(r"[A-Za-zÀ-ɏ؀-ۿ]", password):
        problems.append("letter")
    if not re.search(r"\d", password):
        problems.append("number")
    if not re.search(r"[^\w\s]|_", password):
        problems.append("symbol")
    if password != password.strip():
        problems.append("spaces")
    lowered = password.lower()
    if lowered in COMMON or re.fullmatch(r"(.)\1{7,}", lowered):
        problems.append("common")
    user_part = email.split("@")[0].lower() if email else ""
    name_parts = [p for p in re.split(r"[\s.\-_]+", full_name.lower()) if len(p) >= 3]
    if (len(user_part) >= 3 and user_part in lowered) or any(p in lowered for p in name_parts):
        problems.append("personal")
    return problems


# ---------------------------------------------------------------- sessions (items 6, 9)
SESSION_COOKIE = "bsid"
REMEMBER_DAYS = 30
SHORT_HOURS = 12


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def session_expiry(remember: bool) -> datetime:
    now = datetime.now(timezone.utc)
    return now + (timedelta(days=REMEMBER_DAYS) if remember else timedelta(hours=SHORT_HOURS))


# ---------------------------------------------------------------- rate limit (item 11)
class RateLimiter:
    """Remembers recent attempts in memory. Too many in the window = blocked for a while."""

    def __init__(self, max_attempts: int, window_seconds: int):
        self.max = max_attempts
        self.window = window_seconds
        self.hits: dict[str, deque] = defaultdict(deque)

    def _clean(self, key: str) -> deque:
        q = self.hits[key]
        cutoff = time.time() - self.window
        while q and q[0] < cutoff:
            q.popleft()
        return q

    def blocked(self, key: str) -> int:
        """0 if allowed, otherwise the number of seconds to wait."""
        q = self._clean(key)
        if len(q) >= self.max:
            return int(q[0] + self.window - time.time()) + 1
        return 0

    def hit(self, key: str) -> None:
        self._clean(key).append(time.time())

    def reset(self, key: str) -> None:
        self.hits.pop(key, None)


# 5 wrong passwords for one email from one computer -> wait 15 minutes.
login_failures = RateLimiter(max_attempts=5, window_seconds=15 * 60)
# Any auth request: 30 per 15 minutes per computer (stops bots hammering the server).
auth_requests = RateLimiter(max_attempts=30, window_seconds=15 * 60)
