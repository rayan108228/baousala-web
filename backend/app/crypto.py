"""
Encryption at rest for sensitive free text (checklist item 5).

Speak Up messages, office replies and feedback can contain personal details, so they are
stored encrypted in the database (Fernet = AES-128 + HMAC). The key lives only in backend/.env (DATA_KEY).
If someone copies the database file without the key, they cannot read these texts.
"""
import os

from cryptography.fernet import Fernet, InvalidToken

PREFIX = "enc:"
_fernet = None


def _f() -> Fernet:
    global _fernet
    if _fernet is None:
        key = os.getenv("DATA_KEY")
        if not key:
            raise RuntimeError("DATA_KEY is missing from backend/.env")
        _fernet = Fernet(key.encode())
    return _fernet


def enc(text: str | None) -> str | None:
    if text is None or text == "":
        return text
    return PREFIX + _f().encrypt(text.encode()).decode()


def dec(value: str | None) -> str | None:
    """Decrypt; values saved before encryption was added are returned as they are."""
    if not value or not value.startswith(PREFIX):
        return value
    try:
        return _f().decrypt(value[len(PREFIX):].encode()).decode()
    except InvalidToken:
        return "[unreadable]"
