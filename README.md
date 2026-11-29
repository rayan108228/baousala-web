# Baousala · بوصلة

The AI compass for student life at Al Akhawayn University (neoCedrus Hackathon 2026).

## How it is built
- `frontend/` – the website (React + Vite + Tailwind). Runs on http://localhost:5173
- `backend/` – the Python server (FastAPI). Runs on port 8000. It holds the secret Gemini key in `backend/.env`.
- The website sends every `/api/...` request to the Python server, so the key never reaches the browser.
- `research/` – sources (Student Handbook 2026-27, Catalog 2025-26, faculty profiles, map data) and findings.

## Start the app (2 terminals)

Terminal 1 – Python server:
```
cd backend
.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```
Note: in this OneDrive folder, uvicorn's `--reload` does not notice file changes. After editing a Python file, stop the server (Ctrl+C) and start it again.

Terminal 2 – website:
```
cd frontend
npm run dev
```
Then open http://localhost:5173

### Demo for the judges (production build, strict security headers)
```
cd frontend
npm run demo
```
Then open http://localhost:4173 (the Python server must be running too).

Test accounts are listed in `backend/demo_accounts.md` (local only, not in the public repository).

> Not included in this public repository: `backend/.env` (secrets), the database, the Student Handbook copy,
> the sample inbox built from real AUI emails (`backend/data/sample_inbox.json`) and the local test accounts.
> Without the sample inbox, Opportunity Radar shows an empty inbox.

## First-time setup on a new computer
```
cd backend
py -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env      (then paste the Gemini key and a DATA_KEY into .env)

cd ..\frontend
npm install
```

## Security
See `SECURITY.md` (the 20-item checklist). Automatic check, with the server and `npm run demo` running:
```
cd backend
.venv\Scripts\python.exe tests\security_check.py
```
Dependency scans: `npm run audit` (frontend) and `.venv\Scripts\python.exe -m pip_audit --local` (backend).
When the app is hosted with HTTPS, add `FORCE_HTTPS=true` and `COOKIE_SECURE=true` to `backend/.env`.

## Rebuilding the data
- Knowledge base for Ask Baousala: `scripts\crawl_aui.py` then `scripts\build_kb.py` (backend folder), then restart the server.
- Campus map: `scripts\build_map.py` (writes `frontend/public/data/campus.json`).

## Secrets
`backend/.env` is listed in `.gitignore`. Never commit it, never paste the key in the website code.
