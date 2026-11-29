# Baousala – Security checklist (20 items)

Automatic proof: start the server and the demo website, then run
`backend\.venv\Scripts\python.exe backend\tests\security_check.py` → **24/24 checks pass** (29 Nov 2026).

| # | Item | Status | How Baousala does it | Where |
|---|---|---|---|---|
| 1 | Hide API keys | ✅ | The Gemini key is only in `backend/.env`. The website never calls Gemini; it asks our server. The test scans the code and the built website for the key. | `backend/.env`, `app/rag.py` |
| 2 | Purge Git secrets | ✅ | `.gitignore` excludes `.env`, the database, the AI model and the knowledge base. The project is not a Git repo yet, so there is no history to purge. Before the first commit, check `git status` shows no `.env`. | `.gitignore` |
| 3 | Use public DB key | ✅ (N/A) | No database key exists in the website. SQLite is a file on the server, reachable only through the API. | `app/db.py` |
| 4 | Row-level security | ✅ | SQLite has no RLS, so every query filters on the signed-in user (`WHERE user_id = ?`), and staff queries filter on their office. Tested: student B cannot see or change student A's data. | all `app/*.py` |
| 5 | Encrypt sensitive data | ✅ | Passwords: scrypt hash. Session cookies and anonymous tracking codes: stored as SHA-256 hashes. Speak Up messages, office replies and feedback: encrypted (Fernet/AES) with `DATA_KEY` from `.env`. No health data is ever stored. | `app/security.py`, `app/crypto.py` |
| 6 | Server-side auth | ✅ | Every protected route checks the session cookie on the server (`Depends(current_user)` / `require_staff`). Tested on 14 endpoints. Anti-forgery header required on every write (CSRF). | `app/auth.py`, `app/main.py` |
| 7 | Lock record access | ✅ | Updates/deletes use `WHERE id = ? AND user_id = ?`. Staff pages refuse students. Office staff can only answer their own office's items. Anonymous senders are stored with `user_id = NULL`. | `app/schedule.py`, `app/speakup.py` |
| 8 | Block field tampering | ✅ | Every input model refuses unknown fields (`extra="forbid"`), so `"role": "staff"` cannot be slipped into a profile update. Interest keys and offices are checked against fixed lists. Staff accounts require a secret invite code. | all input models |
| 9 | Secure session cookies | ✅ | `HttpOnly` (JavaScript can't read it), `SameSite=Strict`, 12 h or 30 days with "Remember me". `Secure` flag when `COOKIE_SECURE=true` (HTTPS). | `app/auth.py` |
| 10 | Hash passwords | ✅ | scrypt with a random salt; constant-time comparison. | `app/security.py` |
| 11 | Rate limit login | ✅ | 5 wrong passwords per email/computer → 15 min wait. Also limits on sign-up/sign-in (30 per 15 min), password change, Ask Baousala (25 per 5 min), Speak Up (6 per 10 min) and Feedback (5 per 10 min). | `app/security.py` + routes |
| 12 | Bot protection | ✅ | Hidden "website" field that only bots fill, plus rate limits. (No CAPTCHA, to keep sign-in simple.) | `app/auth.py`, `pages/Login.jsx` |
| 13 | Parameterize queries | ✅ | All SQL uses `?` placeholders; no user text is ever pasted into SQL. Tested with an SQL injection login. | all `app/*.py` |
| 14 | Validate all input | ✅ | Pydantic models with types, lengths and allowed values on every route; the website checks the same rules (password, @aui.ma email, times). | all input models |
| 15 | Escape user content | ✅ | React escapes all text; answers use Markdown without HTML; map labels are escaped. No `dangerouslySetInnerHTML`. Speak Up texts also pass the bad-word filter. | `pages/*.jsx`, `app/moderation.py` |
| 16 | Restrict file uploads | ✅ | Baousala has no file uploads at all, and requests over 64 KB are refused (413). | `app/main.py` |
| 17 | Trim API responses | ✅ | Responses only contain what the page needs: never password hashes, session hashes or anonymous senders. Errors return a short code, never a stack trace. | `public_user()`, `staff_view()`, `server_error()` |
| 18 | Security headers | ✅ | API: nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, CSP `default-src 'none'`, no-store. Website (demo build): strict CSP (`script-src 'self'`, only Esri tiles allowed), DENY framing, nosniff. | `app/main.py`, `frontend/vite.config.js` |
| 19 | Force HTTPS | ✅ ready | The demo runs on `localhost` (HTTP is normal there). When hosted: set `FORCE_HTTPS=true` (redirects to https + HSTS) and `COOKIE_SECURE=true` in `backend/.env`. | `app/main.py`, `app/auth.py` |
| 20 | Scan dependencies | ✅ | `npm run audit` (website) → 0 vulnerabilities. `python -m pip_audit --local` (server) → no known vulnerabilities. | `frontend/package.json` |

## Staff accounts
Creating a **Staff** account (any office, including Admin) requires the staff invite code `STAFF_INVITE_CODE` from `backend/.env`.
The server checks it in constant time, and 5 wrong codes from one computer block attempts for 15 minutes. Students cannot become staff.

## Privacy
- Anonymous Speak Up messages: no user id, no IP stored; the tracking code is kept only in the sender's browser.
- Ask Baousala questions are not saved. The local search model runs on the laptop; only the question and the matching excerpts are sent to Gemini.
- Students can download all their data or delete their account (Profile → Data & privacy).
